exec(open('build.py').read())
o=g.copy();f0=f
b=bare();(cx,cy),(rx,ry)=STAND['ice'];disc=ell((cx,cy),(rx,ry))&~ell((cx,cy),(int(rx*.74),int(ry*.74)))&1
bush=cv2.GaussianBlur(fill([(1000,535),(996,522),(1008,508),(1024,506),(1044,512),(1054,526),(1048,540),(1026,545)]).astype(np.float32),(0,0),1)
def putbare(o,x,y,k):
    global f
    f=b;q=o.copy();o=stand(o,'ice',x,y,k,only=disc);f=f0;inn=blur(ell((int(x),int(y)),(int(149*k*.735),int(51*k*.735))),1.5)[...,None];return o*(1-inn)+q*.93*inn
o=stand(o,'palace',206,402,.86)
o=putbare(o,938,420,1.);o=stand(o,'tower',946,416,.74,.3)
o=putbare(o,950,884,.97);o=stand(o,'beast',950,880,1.,.3)
o=stand(o,'ice',224,930,.9)
A=np.float32([[1,0,-842],[0,1,-2]]);z=(W0,i.shape[0]);a=cv2.warpAffine(bush,A,z)[...,None];o=o*(1-a)+cv2.warpAffine(f,A,z)*a
o=over(o,cv2.warpAffine(o,np.float32([[1,0,-44],[0,1,3]]),(W0,i.shape[0])),fill([(153,601),(152,590),(168,568),(186,562),(188,582),(168,606)]),1.8)
v=o.clip(0,255).astype(np.uint8);cv2.imwrite('blue.png',v)

w=np.vstack([np.hstack([v[480:760,120:420],v[640:920,780:1080]]),np.hstack([v[640:1060,60:360],v[80:500,780:1080]])]);cv2.imwrite('v.png',cv2.resize(w,None,fx=2,fy=2))
