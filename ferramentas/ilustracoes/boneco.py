"""Boneco 3D articulado: postura exata + musculo alvo pintado. Uso: boneco.py SAIDA [nome ...]"""
import sys, json, math, pathlib
import numpy as np
from playwright.sync_api import sync_playwright
V=lambda *a: np.array(a,float)
def n(v): return v/np.linalg.norm(v)
def ik(a,b,l1,l2,hint):
    d=b-a; L=np.linalg.norm(d); m=(l1+l2)*.999
    if L>m: b=a+d/L*m; d=b-a; L=m
    x=(l1*l1-l2*l2+L*L)/(2*L); h=math.sqrt(max(l1*l1-x*x,0)); u=d/L
    p=hint-u*np.dot(hint,u); return a+u*x+n(p)*h, b
# materiais
G,ALVO,SEC,SHORT,METAL,FITA,ANEL,MADEIRA=0,1,2,3,4,5,6,7
UA,FA,TH,SH=.30,.27,.44,.44
def corpo(P,U,F,maos,pes,cot,joe,dedos,alvo=(),sec=(),olhar=None,encolhe=0,pega=None,so=None):
    """P pelve, U direcao da coluna, F frente do peito; [esq,dir] para maos, pes, dicas."""
    U=n(U); F=n(F-U*np.dot(F,U)); S=np.cross(F,U); pr=[]
    def m(k): return ALVO if k in alvo else SEC if k in sec else G
    def c(a,b,r1,r2,k=G,s=.03): pr.append([*a,r1,*b,r2,k,s])
    T=lambda f,u,s: P+F*f+U*u+S*s
    N=T(0,.55,0); O=n(olhar) if olhar is not None else U
    c(T(0,.02,-.075),T(0,.02,.075),.115,.115,SHORT)
    c(T(0,.12,-.05),T(0,.12,.05),.10,.10); c(T(0,.24,-.06),T(0,.24,.06),.105,.105)
    c(T(0,.38,-.085),T(0,.38,.085),.115,.115)
    c(N-U*.06,N+O*.08,.062,.055); c(N+O*.17-F*.005,N+O*.225+F*.005,.082,.092)
    for y in (.12,.195,.27):
        for s in (-1,1): c(T(.082,y,s*.034),T(.085,y+.025,s*.034),.036,.036,m("abd"),.008)
    for s in (-1,1): c(T(.03,.12,s*.115),T(.035,.24,s*.125),.035,.04,m("obl"),.015)
    todos=m
    for i,s in enumerate((-1,1)):
        m=todos if so in (None,i) else (lambda k: G)
        om=T(0,.475+encolhe,s*.205); q=P+S*s*.095-U*.01
        e,h=ik(om,maos[i],UA,FA,cot[i]); k,p=ik(q,pes[i],TH,SH,joe[i])
        ax=n(e-om); ab=n(h-e)
        # frente do braco = lado para onde o antebraco dobra
        fb=ab-ax*np.dot(ab,ax); fb=n(fb) if np.linalg.norm(fb)>.05 else n(F-ax*np.dot(F,ax)+1e-6)
        # peitoral
        c(T(.075,.40,s*.055),T(.055,.425,s*.135),.066,.055,m("peito"),.010)
        # dorsal, trapezio
        c(T(-.055,.37,s*.115),T(-.05,.16,s*.045),.075,.045,m("dorsal"),.012)
        c(T(-.085,.42,s*.05),T(-.07,.30,s*.03),.05,.035,m("romb"),.012)
        c(T(-.035,.53,s*.04),T(-.02,.50+encolhe,s*.15),.05,.045,m("trap"),.015)
        c(T(-.075,.05,s*.035),T(-.07,.18,s*.035),.04,.035,m("lombar"),.015)
        c(om,om+ax*.09,.068,.05,m("ombro"),.012)
        c(om,om-F*.03+ax*.03,.06,.055,m("ombpost") if "ombpost" in alvo+sec else m("ombro"),.012)
        c(om,e,.045,.036)
        c(om+ax*.10+fb*.022,om+ax*.22+fb*.022,.038,.036,m("biceps"),.012)
        c(om+ax*.09-fb*.024,om+ax*.22-fb*.020,.040,.034,m("triceps"),.012)
        c(e,e+ab*.11,.040,.042,m("anteb"),.015); c(e+ab*.10,h-ab*.02,.040,.026,m("anteb"),.015)
        dm=pega[i] if pega is not None else ab
        c(h,h+n(dm)*.055,.034,.032); 
        if pega is not None: c(h+n(dm)*.055,h+n(dm)*.11,.027,.018)
        # pernas
        at=n(k-q); ap=n(p-k); fk=joe[i]-at*np.dot(joe[i],at); fk=n(fk)
        c(q,k,.085,.052); c(q,q+at*.10,.097,.088,SHORT,.01)
        c(q+at*.12+fk*.026+S*s*.012,q+at*.36+fk*.016+S*s*.006,.076,.050,m("quad"),.012)
        c(q+at*.13-fk*.032,q+at*.34-fk*.018,.060,.040,m("post"),.012)
        c(q-F*.075-U*.005,q-F*.06-U*.05,.082,.07,(m("gluteo")+10) if m("gluteo") else SHORT,.012)
        fs=ap; tr=-(fk-ap*np.dot(fk,ap)); tr=n(tr)
        c(k,p,.048,.032); c(k+ap*.09+tr*.026,k+ap*.19+tr*.018,.046,.036,m("pant"),.015)
        t=n(dedos[i]); c(p-t*.035,p+t*.13,.036,.026)
    return pr
def barra(x,y,z=1.6,r=.017): return [[x,y,-z,r,x,y,z,r,METAL,0]]
def argola(p,eixo=(1,0,0),topo=3.2):
    # aro feito de segmentos; p = ponto da pegada (parte de baixo do aro)
    p=V(*p); e=n(V(*eixo)); R=.095; C=p+V(0,R,0); o=[]; N=14
    pt=[C+e*R*math.sin(2*math.pi*i/N)-V(0,R*math.cos(2*math.pi*i/N),0) for i in range(N)]
    for i in range(N): o.append([*pt[i],.015,*pt[(i+1)%N],.015,MADEIRA,0])
    o.append([*(C+V(0,R,0)),.011,C[0],topo,C[2],.011,FITA,0]); return o
A=dict
def par(f,u,s): return [V(f,u,-s),V(f,u,s)]
B=2.25
def pend(P,mz,U=(0.05,1,0),cot=None,**k):
    return corpo(V(*P),V(*U),V(1,0,0),par(0,B-.03,mz),par(P[0]-.12,P[1]-.86,.09),cot or par(-.1,-1,.8),par(1,0,0),par(.35,-1,0),**k)
def flex(mz,py,cot,**k):
    # corpo reto dos pes (tras) ate os ombros
    pe=V(-.0,.09,0); om=V(1.33,py,0); u=n(om-pe); P=pe+u*.87
    f=V(u[1],-u[0],0)
    return corpo(P,u,f,[V(1.33+k.get("dx",0),.045,-mz),V(1.33+k.get("dx",0),.045,mz)],par(0,.09,.09),cot,par(.1,-1,0),par(.25,-1,0),olhar=n(u+V(0,.12,0)),
        pega=k.get("pega") or par(1,-.05,0),**{a:b for a,b in k.items() if a not in("pega","dx")})
def remada(mz,cot,eixo,**k):
    pe=V(1.0,.09,0); u=n(V(-.80,1,0)); P=pe+u*.87
    f=V(1,.8,0); f=n(f-u*np.dot(f,u)); om=P+u*.475
    m=[om+f*.20+V(.05,0,0)+V(0,0,s*mz) for s in(-1,1)]
    if "maos" in k: m=k.pop("maos")(om,f,u)
    r=corpo(P,u,f,m,par(1.0,.09,.09),cot,par(.3,1,0),par(.3,1,0),olhar=n(u+f*.15),**k)
    for q in m: r+=argola(q,eixo,3.0)
    return r
def ex():
    E={}
    # cam: (alvo xyz, azimute graus [0=lateral, 90=de frente, -90=costas], elevacao, distancia)
    lat=dict(alvo=("dorsal",),sec=("romb","biceps"))
    E["barra-pronada"]=(pend((0,1.48,0),.36,**lat)+barra(0,B),((0,1.42,0),-68,2,4.6))
    E["barra-supinada"]=(pend((-.02,1.50,0),.17,cot=par(.9,-1,.15),alvo=("dorsal","biceps"),sec=("romb",))+barra(0,B),((0,1.42,0),-32,2,4.6))
    E["negativa-na-barra"]=(pend((0,1.32,0),.34,**lat)+barra(0,B),((0,1.32,0),-55,2,4.8))
    E["barra-escapular"]=(pend((0,1.20,0),.27,alvo=("trap","romb"),sec=("dorsal",),encolhe=-.02)+barra(0,B),((0,1.28,0),-75,2,4.9))
    E["dead-hang"]=(pend((0,1.14,0),.23,U=(0,1,0),alvo=("anteb",),sec=("dorsal","ombro"),encolhe=.03)+barra(0,B),((0,1.25,0),55,0,5.0))
    E["flexao"]=(flex(.27,.40,par(-1,.5,.45),alvo=("peito",),sec=("triceps","ombro")),((.72,.36,0),48,1,3.5))
    E["flexao-aberta"]=(flex(.46,.38,par(-.35,.5,1),alvo=("peito",),sec=("ombro",)),((.78,.34,0),58,3,3.5))
    E["flexao-diamante"]=(flex(.05,.42,par(-.9,.4,.75),dx=-.06,pega=[V(.8,0,.35),V(.8,0,-.35)],alvo=("triceps",),sec=("peito",)),((.72,.36,0),48,3,3.5))
    pe=V(0,.09,0); om=V(1.30,.36,0); u=n(om-pe)
    E["prancha"]=(corpo(pe+u*.87,u,V(u[1],-u[0],0),[V(1.58,.045,-.17),V(1.58,.045,.17)],par(0,.09,.09),par(0,-1,0),par(.1,-1,0),par(.25,-1,0),alvo=("abd","obl"),sec=("ombro",),olhar=n(u+V(0,.08,0)),pega=par(1,0,0)),((.76,.36,0),24,0,3.6))
    E["remada-nas-argolas"]=(remada(.24,par(-.3,-1,.1),(1,0,0),alvo=("dorsal","romb"),sec=("biceps","ombpost")),((.40,.86,0),-70,-4,3.9))
    E["remada-argola-aberta"]=(remada(.42,par(-.1,-.7,1),(0,0,1),alvo=("romb","ombpost"),sec=("dorsal","trap")),((.40,.86,0),-68,-4,3.9))
    E["face-pull"]=(remada(.30,par(-.4,-.3,1),(0,0,1),maos=lambda om,f,u:[om+f*.13+u*.24+V(0,0,s*.27) for s in(-1,1)],alvo=("ombpost","romb"),sec=("trap",)),((.40,.86,0),-80,-4,3.9))
    mg=[V(.03,1.02,-.29),V(.03,1.02,.29)]; r=corpo(V(-.12,1.02,0),V(.28,1,0),V(1,-.28,0),mg,par(-.62,.52,.08),par(-1,.5,.2),par(1,-.2,0),par(-.6,-1,0),alvo=("peito","triceps"),sec=("ombro",))
    for q in mg: r+=argola(q,(1,0,0),3.0)
    E["mergulho-nas-argolas"]=(r,((-.1,1.05,0),42,2,3.7))
    E["rosca-direta"]=(corpo(V(0,.96,0),V(-.02,1,0),V(1,0,0),par(.32,1.20,.20),par(0,.09,.11),par(-.2,-1,0),par(1,0,0),par(1,-.2,.15),alvo=("biceps",),sec=("anteb",))+[[.35,1.225,-.62,.014,.35,1.225,.62,.014,METAL,0]]+[[.35,1.225,s*.52,.022,.35+.11*math.cos(j*math.pi/12),1.225+.11*math.sin(j*math.pi/12),s*.52,.022,FITA,0] for s in(-1,1) for j in range(24)],((.05,.90,0),66,4,4.1))
    E["agachamento"]=(corpo(V(-.36,.50,0),V(.52,1,0),V(1,-.5,0),par(.55,.98,.17),par(0,.09,.17),par(0,-1,.2),par(1,.2,.28),par(1,-.2,.3),alvo=("quad",),sec=("gluteo","post"),olhar=V(.15,1,0)),((0,.72,0),30,3,3.4))
    pp=[V(-.50,.13,-.10),V(.52,.09,.10)]
    E["passada"]=(corpo(V(0,.56,0),V(.06,1,0),V(1,0,0),par(.0,.66,.27),pp,par(-1,0,.4),[V(1,-.6,0),V(1,.4,0)],[V(.6,-1,0),V(1,-.2,0)],so=1,alvo=("quad","gluteo"),sec=("post",)),((0,.72,0),24,3,3.6))
    pb=[V(-.62,.50,-.10),V(.42,.09,.10)]
    E["agachamento-bulgaro"]=(corpo(V(-.05,.56,0),V(.22,1,0),V(1,-.2,0),par(.36,1.00,.04),pb,par(-.2,-1,.5),[V(1,-.9,0),V(1,.3,0)],[V(-1,-.15,0),V(1,-.2,0)],so=1,alvo=("quad","gluteo"),sec=("post",))+[["box",-.80,.22,0,.17,.22,.42]],((-.12,.72,0),24,4,3.7))
    # capas das rotinas: grupo muscular em destaque, de perto
    def pe(maos,cot,**k): return corpo(V(0,.96,0),V(0,1,0),V(1,0,0),maos,k.pop("pes",par(0,.09,.13)),cot,par(1,0,.1),par(1,-.2,.25),**k)
    alto=[V(.06,1.74,-.40),V(.06,1.74,.40)]
    E["capa-costas"]=(pe(alto,par(-.1,-.3,1),alvo=("dorsal","romb","trap"),sec=("ombpost",)),((0,1.36,0),-78,3,2.75))
    E["capa-peito"]=(pe(par(.06,.98,.36),par(-.5,0,1),alvo=("peito",),sec=("ombro",)),((0,1.36,0),66,2,2.6))
    E["capa-perna"]=(pe(par(.0,.96,.34),par(-.5,0,1),pes=[V(-.14,.09,-.15),V(.16,.09,.13)],alvo=("quad",),sec=("pant",)),((0,.56,0),58,2,2.9))
    E["capa-braco"]=(pe(alto,par(-.1,-.3,1),alvo=("biceps","triceps"),sec=("anteb","ombro")),((0,1.42,0),74,2,2.75))
    E["capa-abdomen"]=(pe(par(.06,.98,.36),par(-.5,0,1),alvo=("abd","obl"),sec=()),((0,1.24,0),70,2,2.4))
    return E
FS="""#version 300 es
precision highp float; precision highp int; uniform sampler2D D; uniform int N; uniform vec3 T,E; uniform vec4 X,Y; uniform float fl; uniform int modo,gl0; out vec4 o;
float rc(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 q=b-a;float h=clamp(dot(p-a,q)/dot(q,q),0.,1.);return length(p-a-q*h)-mix(r1,r2,h);}
float bx(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.02;}
vec4 M; vec2 map(vec3 p){float d=1e3,w=1e3,m=0.;for(int i=0;i<N;i++){vec4 a=texelFetch(D,ivec2(0,i),0),b=texelFetch(D,ivec2(1,i),0),c=texelFetch(D,ivec2(2,i),0);
 float q=rc(p,a.xyz,b.xyz,a.w,b.w);if(q<w){w=q;m=c.x;}float k=c.y;if(k>0.){float h=max(k-abs(d-q),0.)/k;d=min(d,q)-h*h*k*.25;}else d=min(d,q);}
 if(X.w>0.){float q=bx(p-X.xyz,Y.xyz);if(q<w)m=5.;d=min(d,q);} if(fl>.5&&p.y<d&&p.y<w){m=9.;}if(fl>.5)d=min(d,p.y);return vec2(d,m);}
vec3 nr(vec3 p){vec2 e=vec2(.0012,0);return normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x));}
vec3 col(int m){if(modo==1&&m>=10)m=3;else if(modo==1&&m<3)m=0;if(m>=10)m-=10;return m==1?vec3(.42,.80,.03):m==2?vec3(.38,.50,.22):m==3?vec3(.13,.135,.14):m==4?vec3(.42,.45,.5):m==5?vec3(.20,.20,.21):m==7?vec3(.68,.46,.26):vec3(.72,.73,.75);}
void main(){vec2 u=(gl_FragCoord.xy-384.)/384.;vec3 f=normalize(T-E),r=normalize(cross(f,vec3(0,1,0))),up=cross(r,f);vec3 d=normalize(f*3.6+r*u.x+up*u.y);
 float t=1.;vec2 h;for(int i=0;i<160;i++){h=map(E+d*t);if(h.x<.0006||t>14.)break;t+=h.x*.85;}
 vec3 bg=vec3(.085),c=bg;if(t<14.){vec3 p=E+d*t,l=normalize(vec3(.35,1.,0)+ -f*.7 - r*.55);
  float s=1.,q=.02;for(int i=0;i<40;i++){float x=map(p+l*q).x;s=min(s,12.*x/q);q+=clamp(x,.01,.15);if(s<.01||q>3.)break;}s=clamp(s,0.,1.);
  if(h.y>8.5&&h.y<9.5){c=bg*mix(.80,1.,s);c=mix(c,bg,clamp((t-5.)/4.,0.,1.));}else{vec3 n=nr(p);float a=0.;for(int i=1;i<5;i++){float x=.03*float(i);a+=(x-map(p+n*x).x)/x*.2;}
  float df=max(dot(n,l),0.)*mix(.35,1.,s);c=col(int(h.y+.5))*(df*.85+.42*(.6+.4*n.y)+.08)*(1.-clamp(a,0.,.6))+pow(max(dot(reflect(d,n),l),0.),24.)*.12*s;c=pow(c,vec3(.85));}}
 if(modo==2){int m=t<14.?int(h.y+.5):0;if(m>=10)m-=10;c=m==1?vec3(1,0,0):m==2?vec3(0,1,0):(t<14.&&(m==0||m==3))?vec3(0,0,1):vec3(0);}o=vec4(c,1);}"""
JS="""({FS,pr,box,T,E,fl,modo})=>{const c=document.createElement('canvas');c.width=c.height=768;const g=c.getContext('webgl2',{preserveDrawingBuffer:true});
const s=(t,x)=>{const h=g.createShader(t);g.shaderSource(h,x);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw g.getShaderInfoLog(h);return h};
const p=g.createProgram();g.attachShader(p,s(g.VERTEX_SHADER,'#version 300 es\\nvoid main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0,1);}'));g.attachShader(p,s(g.FRAGMENT_SHADER,FS));g.linkProgram(p);g.useProgram(p);
const d=new Float32Array(pr.length*12);pr.forEach((r,i)=>d.set(r,i*12));g.bindTexture(g.TEXTURE_2D,g.createTexture());g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,3,pr.length,0,g.RGBA,g.FLOAT,d);
for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.NEAREST);const u=n=>g.getUniformLocation(p,n);
g.uniform1i(u('N'),pr.length);g.uniform3fv(u('T'),T);g.uniform3fv(u('E'),E);g.uniform1f(u('fl'),fl);g.uniform1i(u('modo'),modo);g.uniform4fv(u('X'),box?[box[1],box[2],box[3],1]:[0,0,0,0]);g.uniform4fv(u('Y'),box?[box[4],box[5],box[6],0]:[0,0,0,0]);
g.viewport(0,0,768,768);g.drawArrays(g.TRIANGLES,0,3);return c.toDataURL('image/png')}"""
if __name__=="__main__":
    import base64
    out=pathlib.Path(sys.argv[1]); out.mkdir(exist_ok=True); E=ex(); q=sys.argv[2:] or list(E)
    with sync_playwright() as p:
        b=p.chromium.launch(channel="chrome",args=["--use-angle=d3d11","--enable-gpu","--ignore-gpu-blocklist"]); g=b.new_page()
        for k in q:
            pr,(T,az,el,dist)=E[k]; box=next((x for x in pr if x[0]=="box"),None); pr=[[float(v) for v in x[:10]]+[0,0] for x in pr if x[0]!="box"]
            a,e=math.radians(az),math.radians(el); dist*=1.0
            # az 0 = camera em +z (lateral); 90 = +x (de frente); -90 = costas
            Ey=[T[0]+dist*math.cos(e)*math.sin(a),T[1]+dist*math.sin(e),T[2]+dist*math.cos(e)*math.cos(a)]
            Ey[1]=max(Ey[1],.12)
            for md,pasta in ((0,"cor"),(1,"cinza"),(2,"mapa")):
                (out/pasta).mkdir(exist_ok=True)
                u=g.evaluate(JS,dict(FS=FS,pr=pr,box=box,T=list(T),E=Ey,fl=1,modo=md)); (out/pasta/f"{k}.png").write_bytes(base64.b64decode(u.split(",")[1]))
        b.close()
