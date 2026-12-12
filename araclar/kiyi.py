"""İskele alanını, üç bağlantısını, güvenli dönüşü, sürüşü ve ses ayarlarını sına."""
import os
import sys
from collections import deque
from pathlib import Path
from playwright.sync_api import sync_playwright


def alan(data):
    # 10 cm oyun ızgarası. Tam daireye dahil kumsal da sayılır; eski ve yeni
    # platformların kesişimi yalnız bir kez sayılır. Fizikteki kenar toleransı yok.
    r, dock, blocks = data['r'], data['dock'], data['blocks']
    island, added, solid, rails = set(), set(), set(), set()
    def rect(x0, z0, x1, z1, pad=0):
        return ((i, j) for i in range(round((x0-pad)*10), round((x1+pad)*10))
                for j in range(round((z0-pad)*10), round((z1+pad)*10)))
    def circle(x,z,d):
        return ((i,j) for i,j in rect(x-d,z-d,x+d,z+d)
                if ((i+.5)/10-x)**2+((j+.5)/10-z)**2 < d*d)
    island.update(circle(0,0,r))
    for deck in dock:
        added.update(rect(*deck))
    # Kapalı bölgeler, her iki sürümde aynı: zemin dışında kalan, yürüyerek
    # aşılamayan cisimleri ayıcığın 0,42 birimlik yarıçapı kadar genişlet.
    for obj in blocks:
        if obj[0]=='cyl':
            _,x,z,d,top,base=obj
            cells=circle(x,z,d+.42)
        else:
            _,a,b,c,d,top,base=obj
            cells=rect(a,b,c,d,.42)
        if top>1.45 and base<2.3:
            (rails if obj[0]=='rail' else solid).update(cells)
    def connect(cells):
        start=(0,70)
        assert start in cells
        left=cells-{start}
        q=deque([start])
        while q:
            x,z=q.popleft()
            for k in ((x+1,z),(x-1,z),(x,z+1),(x,z-1)):
                if k in left:
                    left.remove(k)
                    q.append(k)
        return cells-left
    before=connect(island-solid)
    after=connect((island|added)-solid-rails)
    for point in [(0,270),(-200,270),(-200,0),(150,270),(150,90)]:
        assert point in after, point
    print("Zemin (kumsal dahil), ek, toplam:",len(island)/100,len(added-island)/100,len(island|added)/100)
    print("Yürünebilir merkezler, yaklaşık:",len(before)/100,len(after)/100,
          "fark: %+.1f%%" % (100*(len(after)/len(before)-1)))
    assert len(added-island)>50000


def run(page, url):
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_default_timeout(90000)
    page.context.set_offline(True)
    page.goto(url)
    page.locator('#ilk-kaydet').click()
    page.wait_for_function('!!window.__oyun?.body && document.querySelector("#hazirlik").hidden')
    # İlk gerçek kareden sonraki hızlandırılmış simülasyonda GPU'yu bekleme.
    page.evaluate('window.__oyun.renderer.render=()=>{}')
    data=page.evaluate("""()=>{
      const a=__oyun,w=a.W;
      return {
        r:w.colliders.find(c=>c.beach&&c.x===0&&c.z===0).r,
        dock:w.colliders.filter(c=>c.dock).map(c=>[c.min.x,c.min.z,c.max.x,c.max.z]),
        blocks:w.colliders.filter(c=>!c.island && !c.dock && c.solid!==false).map(c=>
          c.type==='cyl'?[c.type,c.x,c.z,c.r,c.y1,c.y0]:[c.rail?'rail':c.type,c.min.x,c.min.z,c.max.x,c.max.z,c.max.y,c.min.y]),
        gates:w.gates.map(g=>g.need),coins:w.coins.length
      }
    }""")
    print("Altınlar:",data['coins'],"kapılar:",data['gates'])
    assert data['coins']==100 and data['gates']==[3,11,7,11]
    alan(data)

    # Gerçek düğme ile gidiş/dönüş ve hareketle otomatik takip iptali.
    assert page.evaluate("__oyun.trailGoal.def.id==='anne' && !__oyun.store.progress().altin")
    page.locator('#kesfet').click()
    page.locator('#iskele').click()
    page.evaluate('__oyun.step(4.9)')
    assert page.evaluate('__oyun.body.pos.z>25 && __oyun.body.groundCollider?.dock')
    page.locator('#iskele').click()
    page.evaluate('__oyun.step(4.9)')
    assert page.evaluate('__oyun.body.pos.z<11 && __oyun.body.groundCollider?.island')
    page.locator('#iskele').click()
    page.keyboard.down('ArrowUp')
    page.evaluate('__oyun.step(.15)')
    page.keyboard.up('ArrowUp')
    assert not page.evaluate('__oyun.following')

    # Sabit başlangıçtan ayrı fizik senaryoları: sol/sağ yolun başından adaya.
    def walk(x,z,key,seconds):
        state=page.evaluate("""([x,z,key,seconds])=>{
          const a=__oyun,b=a.body;
          Object.assign(b.pos,{x,z,y:1.041});Object.assign(b.vel,{x:0,y:0,z:0});b.facing=Math.PI;
          const press=(kind,code)=>document.body.dispatchEvent(new KeyboardEvent(kind,{code,bubbles:true}));
          press('keydown','KeyC');press('keyup','KeyC');a.step(.1);
          press('keydown',key);a.step(seconds);press('keyup',key);a.step(.35);
          return [b.pos.x,b.pos.z,b.pos.y,b.surface,b.grounded,b.safe];
        }""",[x,z,key,seconds])
        print('Yaya',x,z,key,state)
        assert state[4] and state[2]>=1
        return state
    assert walk(0,7,'ArrowDown',3.6)[1]>29
    assert walk(0,27,'ArrowLeft',2.38)[0]<-19
    assert walk(-20,27,'ArrowUp',3.24)[1]<1
    assert walk(-20,0,'ArrowRight',.96)[0]>-13
    assert walk(0,27,'ArrowRight',1.79)[0]>14
    assert walk(15,27,'ArrowUp',2.1)[1]<11
    assert walk(15,10,'ArrowLeft',.61)[0]<11
    walk(0,27,'ArrowRight',.62)
    safe=page.evaluate('__oyun.body.safe')
    page.evaluate("""()=>{Object.assign(__oyun.body.pos,{x:0,y:-1.2,z:36});__oyun.step(.5)}""")
    assert page.evaluate("s=>Math.hypot(__oyun.body.pos.x-s.x,__oyun.body.pos.z-s.z)<.01",safe)

    # Garaj menüsü, gerçek gaz ve fren, kornanın hata vermemesi ve araçtan iniş.
    page.locator('#garaj-dugme').click()
    page.locator('.gr-sur').click()
    page.wait_for_function('__oyun.inCar')
    page.evaluate("""()=>{const c=__oyun.carBody;Object.assign(c.pos,{x:-18,y:1.041,z:27});
                    c.yaw=Math.PI/2;__oyun.step(.12)}""")
    page.keyboard.down('ArrowUp')
    page.evaluate('__oyun.step(1.65)')
    page.keyboard.up('ArrowUp')
    print('Araba',page.evaluate('[__oyun.carBody.pos,__oyun.carBody.surface,__oyun.carBody.speed]'))
    assert page.evaluate("__oyun.carBody.speed>8 && __oyun.carBody.pos.x>-4 && __oyun.carBody.surface==='ahsap'")
    page.keyboard.press('KeyH')
    page.keyboard.down('ArrowDown')
    page.evaluate('__oyun.step(.43)')
    assert page.evaluate('Math.abs(__oyun.carBody.speed)<1.0')
    page.evaluate('__oyun.step(.43)')
    page.keyboard.up('ArrowDown')
    assert page.evaluate('__oyun.carBody.speed<0')
    page.keyboard.press('KeyX')
    page.evaluate('__oyun.step(.4)')
    assert not page.evaluate('__oyun.inCar')
    page.locator('#ev-dugme').click()
    for id in ['#fx-seviye','#muzik-seviye','#ses-seviye']:
        page.locator(id).press('End')
        page.locator(id).press('ArrowLeft')
    page.locator('#devam').click()
    page.locator('#ev-dugme').click()
    assert page.evaluate("['fx','ses','muzik'].every(x=>document.getElementById(x+'-seviye').value==='99')")
    assert not errors,errors
    print('İskele, kurtarma, garaj, gaz-fren-geri, sesler: tamam.')


if __name__=='__main__':
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),
            args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        try:
            run(b.new_page(viewport={'width':840,'height':580}),Path(sys.argv[1]).resolve().as_uri())
        finally:
            b.close()
