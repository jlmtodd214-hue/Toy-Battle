import cv2,numpy as np
i=cv2.imread('in.png')
# rough outlines with their stands (beast, ice, tower, palace)
P=dict(
beast=[(170,120),(172,100),(205,92),(222,150),(224,200),(262,200),(275,290),(290,285),(296,330),(298,395),(322,412),(322,432),(300,450),(215,458),(150,445),(114,420),(114,405),(130,385),(128,340),(146,280),(168,272),(176,230),(160,200),(160,182),(188,172),(200,160)],
ice=[(928,172),(950,225),(968,255),(975,262),(992,300),(1012,350),(1050,375),(1086,405),(1086,425),(1050,450),(960,472),(900,468),(830,455),(790,425),(790,400),(815,385),(840,375),(855,320),(882,262),(905,235)],
tower=[(211,498),(222,530),(236,590),(240,590),(248,595),(252,636),(258,622),(286,624),(284,660),(296,690),(285,705),(283,740),(262,760),(252,775),(252,800),(262,905),(300,935),(300,965),(270,982),(215,990),(170,982),(140,962),(137,950),(120,950),(122,940),(135,930),(118,880),(135,820),(155,760),(145,730),(135,690),(165,655),(170,595),(180,595),(192,600),(200,545)],
palace=[(945,612),(958,650),(1010,685),(1015,715),(1005,750),(1020,735),(1040,722),(1055,735),(1082,765),(1080,795),(1066,850),(1088,875),(1088,900),(1060,930),(1000,950),(930,958),(870,945),(820,915),(808,890),(812,870),(815,860),(810,820),(825,795),(815,750),(840,715),(855,712),(882,745),(895,750),(880,720),(880,690),(905,670),(932,660)])
out=[]
for n,q in P.items():
    q=np.array(q,np.int32);x0,y0=q.min(0)-14;x1,y1=q.max(0)+14;x0=max(x0,0);x1=min(x1,i.shape[1]);c=i[y0:y1,x0:x1]
    m=np.zeros(c.shape[:2],np.uint8);cv2.fillPoly(m,[q-[x0,y0]],1);big=cv2.dilate(m,np.ones((9,9)));small=cv2.erode(m,np.ones((31,31)))
    hsv=cv2.cvtColor(c,cv2.COLOR_BGR2HSV);green=(hsv[...,0]>34)&(hsv[...,0]<56)&(hsv[...,1]>190)
    g=np.where(big==0,0,np.where(small>0,1,np.where(green,2,3))).astype(np.uint8)
    cv2.grabCut(c,g,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK)
    a=((g==1)|(g==3)).astype(np.uint8);a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((3,3)));l,st=cv2.connectedComponentsWithStats(a)[1:3];a=(l==1+st[1:,4].argmax()).astype(np.uint8)
    h=a*0;cs,_=cv2.findContours(a,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE);hh=_[0]
    for k,cc in enumerate(cs):
        if hh[k][3]<0: cv2.drawContours(h,cs,k,1,-1)
    for k,cc in enumerate(cs):
        if hh[k][3]>=0 and cv2.contourArea(cc)>60: cv2.drawContours(h,cs,k,0,-1)
    h|=a; np.save(n+'.npy',h);np.save(n+'-at.npy',[x0,y0])
    al=cv2.GaussianBlur(h.astype(np.float32),(0,0),.8)[...,None];v=c*al+np.float32([255,0,255])*(1-al);out.append(cv2.resize(v,(500,int(500*v.shape[0]/v.shape[1]))))
H=max(o.shape[0] for o in out);cv2.imwrite('cut.png',np.hstack([cv2.copyMakeBorder(o,0,H-o.shape[0],0,0,cv2.BORDER_CONSTANT) for o in out]))
