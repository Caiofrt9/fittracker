"""Pinta o musculo alvo (verde-limao) sobre o boneco cinza, pelo mapa do 3D."""
import sys,pathlib,numpy as np
from PIL import Image,ImageFilter
out=pathlib.Path(sys.argv[1]); out.mkdir(exist_ok=True); T=640
for f in sorted(pathlib.Path("fim").glob("*.png")):
    im=np.asarray(Image.open(f).convert("RGB").resize((T,T),3)).astype(float)/255
    mp=Image.open(f"base/mapa/{f.name}").convert("RGB").resize((T,T),3)
    # MaxFilter fecha as frestas entre musculos vizinhos; o borrao da borda macia
    mk=np.asarray(mp.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2.6))).astype(float)/255
    lum=im@[.3,.59,.11]; sat=im.max(2)-im.min(2)
    corpo=np.clip((lum-.055)/.06,0,1)*np.clip((.30-sat)/.12,0,1)          # so no corpo, nunca no fundo nem na argola
    corpo=np.asarray(Image.fromarray((corpo*255).astype("uint8")).filter(ImageFilter.GaussianBlur(.7))).astype(float)/255
    L=np.clip(lum,0,1)[...,None]
    def tinta(c,g): c=np.array(c); x=np.clip((.30+.78*L)*g,0,1.25); return np.clip(c*x+np.clip(x-.85,0,1)*.45,0,1)
    a=np.clip(mk[...,0:1]*1.15,0,1)*corpo[...,None]; b=np.clip(mk[...,1:2]*1.15,0,1)*corpo[...,None]*(1-a)
    res=im*(1-a*.95-b*.80)+tinta((.56,.98,.04),1.12)*a*.95+tinta((.50,.62,.30),1.0)*b*.80
    # enquadra o corpo num quadrado, com folga
    ys,xs=np.where((np.asarray(mp).max(2)>100)|((lum>.35) if f.stem.startswith(("flexao","prancha")) else False)); w=xs.max()-xs.min(); h=ys.max()-ys.min(); l=int(min(T,max(w,h)*1.14))
    if f.stem.startswith("capa"): Image.fromarray((np.clip(res,0,1)*255).astype("uint8")).save(out/f.name); continue
    x=int(np.clip((xs.max()+xs.min()-l)/2,0,T-l)); y=int(np.clip((ys.max()+ys.min()-l)/2,0,T-l))
    Image.fromarray((np.clip(res,0,1)*255).astype("uint8")).crop((x,y,x+l,y+l)).resize((512,512),3).save(out/f.name)
