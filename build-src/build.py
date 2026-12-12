import os
d=os.path.dirname(os.path.abspath(__file__))
r=lambda f:open(os.path.join(d,f),encoding='utf-8').read()
p=r('page.html').replace('/*@@CHARS@@*/',r('chars.js')).replace('/*@@GAME@@*/',r('game.js'))
out=os.path.join(d,'..','index.html')
open(out,'w',encoding='utf-8').write(p)
print(len(p))
