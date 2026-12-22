"""PNG do render -> WebP do app. Sombra com queda suave e tom azul-noite; brilho do LED já embutido."""
import sys,os,numpy as np
from PIL import Image,ImageFilter
SRC,DST=sys.argv[1],sys.argv[2];os.makedirs(DST,exist_ok=True);tot=0
def save(im,n,q):
    global tot;p=f'{DST}/{n}.webp';im.save(p,'WEBP',quality=q,alpha_quality=90,method=6);tot+=os.path.getsize(p);return os.path.getsize(p)
for f in sorted(os.listdir(SRC)):
    n=f[:-4];im=Image.open(f'{SRC}/{f}').convert('RGBA');w,h=im.size
    if n.endswith('sombra'):
        # o render recorta a sombra no contorno do veículo: estende para baixo dele, senão sobra um fio claro na borda
        v=np.asarray(Image.open(f'{SRC}/{n[:-6]}cor-azul.png').getchannel('A'))>0;sh=im.getchannel('A')
        im.putalpha(Image.fromarray(np.where(v,np.asarray(sh.filter(ImageFilter.MaxFilter(15))),np.asarray(sh))))
        a=np.asarray(im.getchannel('A')).astype(float);y,x=np.mgrid[0:h,0:w];b=np.asarray(Image.open(f'{SRC}/{n[:-6]}cor-azul.png').getchannel('A'))>128
        ys,xs=np.nonzero(b);bot=ys.max();cx=(xs.min()+xs.max())/2;rx=(xs.max()-xs.min())/2
        cy=bot-h*.09;d=np.hypot((x-cx)/(rx*1.22),(y-cy)/(h*.20));m=np.clip((1.25-d)/.75,0,1);m=m*m*(3-2*m)
        a=np.clip(a*m*1.0,0,255);A=Image.fromarray(a.astype('uint8')).filter(ImageFilter.GaussianBlur(w/320))
        im=Image.new('RGBA',(w,h),'#0e1a38');im.putalpha(A);im=im.resize((w//2,h//2),Image.LANCZOS);k=save(im,n,70)
    elif '-led-' in n:
        g=im.filter(ImageFilter.GaussianBlur(w/75));g.putalpha(g.getchannel('A').point(lambda v:int(v*.75)));g.alpha_composite(im);k=save(g,n,82)
    elif '-roda-' in n: k=save(im,n,80)
    elif n.startswith('cena'): k=save(im,n,74)
    else: k=save(im,n,84 if 'cor' in n else 82)
    print(n,k//1024,end=' | ')
print('\ntotal KB',tot//1024)
