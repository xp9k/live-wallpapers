// Step 1 of the library: a solitary wave runs up a slope and turns over. Fully nonlinear potential flow: the complex potential
// w = phi + i psi is analytic in the water, so Cauchy's integral along its edge gives the unknown half of w from the known one
// (Vinje and Brevig 1981), and the surface moves with the water (Longuet-Higgins and Cokelet 1976). Depth 1, gravity 1.
// java Bem.java <folder>    writes <folder>/<case>.wave for every case below, all at once.
import java.io.*;import java.nio.file.*;import java.util.*;import java.util.concurrent.*;
public class Bem{
  // name, height of the wave, slope, depth of the shelf behind the slope, smallest distance of two points
  static Object[][] cases={{"strong",.45,1/12.,.30,.0075},{"steep",.35,1/10.,.22,.0075},{"middle",.45,1/22.,.34,.0065},{"weak",.45,1/35.,.40,.0055},{"spill",.50,1/70.,.50,.0045}};
  public static void main(String[] a)throws Exception{
    Path out=Path.of(a[0]);Files.createDirectories(out);
    ExecutorService pool=Executors.newFixedThreadPool(cases.length);List<Future<?>> all=new ArrayList<>();
    for(Object[] c:cases)if(a.length<2||Arrays.asList(a).contains(c[0]))all.add(pool.submit(()->{try{new Bem((String)c[0],(double)c[1],(double)c[2],(double)c[3],(double)c[4],out).run();}catch(Throwable e){e.printStackTrace();}}));
    for(Future<?> f:all)f.get();pool.shutdown();
  }
  final String name;final double H0,slope,shelf,fine;final Path out;
  final double flat=15,start=7.5,L;double t=0;
  double[] X,Y,F;          // surface from left to right, potential
  double[] U,V;            // its velocity
  double[] bx,by,bf;       // walls and ground in the order of the contour, potential there
  Bem(String n,double h,double s,double e,double d,Path o){name=n;H0=h;slope=s;shelf=e;fine=d;out=o;L=flat+(1-e)/s+12;}
  double ground(double x){return -Math.max(shelf,1-Math.max(0,x-flat)*slope);}

  void run()throws Exception{
    double K=Math.sqrt(.75*H0/(1+H0)),c=Math.sqrt(1+H0);
    int n=260;X=new double[n];Y=new double[n];F=new double[n];
    for(int i=0;i<n;i++){X[i]=L*i/(n-1.);double q=1/Math.cosh(K*(X[i]-start));Y[i]=H0*q*q;}
    regrid();
    double[] psi=new double[X.length];for(int i=0;i<psi.length;i++)psi[i]=c*Y[i];
    begin(psi);
    double mass0=mass(),energy0=0;int step=0;double shown=-1,told=0;
    try(DataOutputStream to=new DataOutputStream(new BufferedOutputStream(Files.newOutputStream(out.resolve(name+".wave"))))){
      to.writeDouble(H0);to.writeDouble(slope);to.writeDouble(shelf);to.writeDouble(flat);to.writeDouble(L);
      velocity(X,Y,F,true);energy0=energy();
      while(t<60){
        double steep=0,top=0;int it=0;for(int i=0;i<X.length;i++)if(Y[i]>top){top=Y[i];it=i;}
        for(int i=1;i<X.length;i++){double dx=X[i]-X[i-1];steep=Math.max(steep,dx<=0?99:(Y[i-1]-Y[i])/dx);}
        double every=steep<.35?.25:steep<1?.06:.025;
        boolean end=touch();
        if(t-shown>=every||end){
          velocity(X,Y,F,true);shown=t;
          to.writeInt(X.length);to.writeInt(bx.length);to.writeDouble(t);
          for(int i=0;i<X.length;i++){to.writeDouble(X[i]);to.writeDouble(Y[i]);to.writeDouble(U[i]);to.writeDouble(V[i]);}
          for(int i=0;i<bx.length;i++){to.writeDouble(bx[i]);to.writeDouble(by[i]);to.writeDouble(bf[i]);}
        }
        if(t>=told||end){told=t+2;velocity(X,Y,F,true);System.out.printf(Locale.ROOT,"%s t %.3f n %d crest x %.2f y %.3f depth %.3f steep %.2f mass %.5f energy %.5f steps %d%n",name,t,X.length,X[it],top,-ground(X[it]),steep,mass()/mass0,energy()/energy0,step);}
        if(end||X[it]>L-5)break;
        double dt=.03;velocity(X,Y,F,true);
        for(int i=1;i<X.length;i++){double d=Math.hypot(X[i]-X[i-1],Y[i]-Y[i-1]);dt=Math.min(dt,.4*d/Math.max(.05,Math.hypot(U[i],V[i])));}
        rk(dt);t+=dt;step++;
        if(step%6==0){smooth(X);smooth(Y);smooth(F);}
        if(step%6==3)regrid();
      }
    }
  }
  // Classic Runge-Kutta; the first stage uses the velocity that is there.
  void rk(double dt){
    int n=X.length;double[] x0=X,y0=Y,f0=F,sx=new double[n],sy=new double[n],sf=new double[n],u=U,v=V,x=X,y=Y;
    double[] w={1,2,2,1},h={.5,.5,1};
    for(int s=0;s<4;s++){
      double[] nx=new double[n],ny=new double[n],nf=new double[n];
      for(int i=0;i<n;i++){
        double uu=i==0||i==n-1?0:u[i],vv=v[i],ff=.5*(u[i]*u[i]+vv*vv)-y[i];
        if(i==0||i==n-1)ff=.5*vv*vv-y[i];
        sx[i]+=w[s]*uu;sy[i]+=w[s]*vv;sf[i]+=w[s]*ff;
        if(s<3){nx[i]=x0[i]+h[s]*dt*uu;ny[i]=y0[i]+h[s]*dt*vv;nf[i]=f0[i]+h[s]*dt*ff;}
      }
      if(s<3){velocity(nx,ny,nf,false);u=U;v=V;x=nx;y=ny;}
    }
    X=new double[n];Y=new double[n];F=new double[n];
    for(int i=0;i<n;i++){X[i]=x0[i]+dt/6*sx[i];Y[i]=y0[i]+dt/6*sy[i];F[i]=f0[i]+dt/6*sf[i];}
  }
  static void smooth(double[] f){
    double[] o=f.clone();int n=f.length;
    for(int i=2;i<n-2;i++)f[i]=(-o[i-2]+4*o[i-1]+10*o[i]+4*o[i+1]-o[i+2])/16;
  }
  // The contour against the clock: ground to the right, up the right wall, surface to the left, down the left wall.
  double[] zx,zy;int solid,right; // solid: nodes before the surface
  void contour(double[] x,double[] y){
    List<double[]> p=new ArrayList<>();
    double at=0;while(at<L){p.add(new double[]{at,ground(at)});double d=-ground(at)*.33;at+=Math.min(.3,d);if(at>L-.05)break;}
    p.add(new double[]{L,-shelf});
    int m=4;for(int i=1;i<m;i++)p.add(new double[]{L,-shelf+(y[y.length-1]+shelf)*i/m});
    solid=p.size();
    for(int i=x.length-1;i>=0;i--)p.add(new double[]{x[i],y[i]});
    m=6;for(int i=1;i<m;i++)p.add(new double[]{0,y[0]+(-1-y[0])*i/m});
    int n=p.size();zx=new double[n];zy=new double[n];for(int i=0;i<n;i++){zx[i]=p.get(i)[0];zy[i]=p.get(i)[1];}
  }
  double[] re,im;int M;
  void matrix(){
    M=zx.length;re=new double[M*M];im=new double[M*M];
    for(int k=0;k<M;k++){
      int row=k*M;
      for(int j=0;j<M;j++){
        int j1=(j+1)%M;if(j==k||j1==k)continue;
        double ax=zx[j]-zx[k],ay=zy[j]-zy[k],cx=zx[j1]-zx[k],cy=zy[j1]-zy[k];
        double lr=.5*Math.log((cx*cx+cy*cy)/(ax*ax+ay*ay)),li=Math.atan2(ax*cy-ay*cx,ax*cx+ay*cy);
        double dx=zx[j1]-zx[j],dy=zy[j1]-zy[j],q=1/(dx*dx+dy*dy);
        double pr=(cx*dx+cy*dy)*q,pi=(cy*dx-cx*dy)*q,qr=(ax*dx+ay*dy)*q,qi=(ay*dx-ax*dy)*q;
        re[row+j]+=pr*lr-pi*li-1;im[row+j]+=pr*li+pi*lr;
        re[row+j1]+=1-(qr*lr-qi*li);im[row+j1]-=qr*li+qi*lr;
      }
      int b=(k+M-1)%M,f=(k+1)%M;
      double ix=zx[b]-zx[k],iy=zy[b]-zy[k],ox=zx[f]-zx[k],oy=zy[f]-zy[k];
      double angle=Math.atan2(ox*iy-oy*ix,ox*ix+oy*iy);if(angle<=0)angle+=2*Math.PI;
      re[row+b]-=1;re[row+f]+=1;
      re[row+k]+=.5*Math.log((ox*ox+oy*oy)/(ix*ix+iy*iy));im[row+k]-=angle;
    }
  }
  // The first potential: a wave that runs without changing carries the stream function c times its height.
  void begin(double[] psi){
    contour(X,Y);matrix();int n=X.length;double[] A=new double[M*M],r=new double[M],s=new double[M];
    for(int i=0;i<n;i++)s[solid+n-1-i]=psi[i];
    for(int k=0;k<M;k++){for(int j=0;j<M;j++){A[k*M+j]=im[k*M+j];r[k]-=re[k*M+j]*s[j];}}
    Arrays.fill(A,0,M,0);A[0]=1;r[0]=0;
    solve(A,r,M);
    for(int i=0;i<n;i++)F[i]=r[solid+n-1-i];
  }
  void velocity(double[] x,double[] y,double[] f,boolean keep){
    contour(x,y);matrix();int n=x.length,s0=solid,s1=solid+n;double[] A=new double[M*M],r=new double[M];
    for(int k=0;k<M;k++){
      int row=k*M;boolean surface=k>=s0&&k<s1;
      if(k==s0||k==s1-1){A[row+k]=1;continue;}
      double sum=0;
      for(int j=0;j<M;j++){
        if(j>=s0&&j<s1){double p=f[s1-1-j];if(surface){A[row+j]=-im[row+j];sum-=re[row+j]*p;}else{A[row+j]=re[row+j];sum-=im[row+j]*p;}}
        else A[row+j]=surface?re[row+j]:im[row+j];
      }
      r[k]=sum;
    }
    solve(A,r,M);
    double[] psi=new double[n];for(int i=0;i<n;i++)psi[i]=r[s1-1-i];
    U=new double[n];V=new double[n];
    for(int i=0;i<n;i++){
      double dx=d(x,i),dy=d(y,i),df=d(f,i),dp=d(psi,i),q=1/(dx*dx+dy*dy);
      U[i]=(df*dx+dp*dy)*q;V[i]=-(dp*dx-df*dy)*q;
    }
    if(keep){bx=new double[M-n];by=new double[M-n];bf=new double[M-n];int o=0;for(int k=0;k<M;k++)if(k<s0||k>=s1){bx[o]=zx[k];by[o]=zy[k];bf[o++]=r[k];}}
  }
  static double d(double[] f,int i){
    int n=f.length;
    if(i==0)return -1.5*f[0]+2*f[1]-.5*f[2];if(i==n-1)return 1.5*f[n-1]-2*f[n-2]+.5*f[n-3];
    if(i==1||i==n-2)return .5*(f[i+1]-f[i-1]);
    return (8*(f[i+1]-f[i-1])-(f[i+2]-f[i-2]))/12;
  }
  static void solve(double[] A,double[] b,int n){
    int[] at=new int[n];for(int i=0;i<n;i++)at[i]=i*n;
    for(int k=0;k<n;k++){
      int p=k;double m=Math.abs(A[at[k]+k]);
      for(int i=k+1;i<n;i++){double v=Math.abs(A[at[i]+k]);if(v>m){m=v;p=i;}}
      if(p!=k){int q=at[k];at[k]=at[p];at[p]=q;double v=b[k];b[k]=b[p];b[p]=v;}
      int rk=at[k];double inv=1/A[rk+k];
      for(int i=k+1;i<n;i++){
        int ri=at[i];double l=A[ri+k]*inv;if(l==0)continue;
        for(int j=k+1;j<n;j++)A[ri+j]-=l*A[rk+j];
        b[i]-=l*b[k];
      }
    }
    for(int i=n-1;i>=0;i--){double s=b[i];int ri=at[i];for(int j=i+1;j<n;j++)s-=A[ri+j]*b[j];b[i]=s/A[ri+i];}
  }
  // Points move together where the surface is bent, and apart where nothing happens.
  void regrid(){
    int n=X.length;double[] s=new double[n];for(int i=1;i<n;i++)s[i]=s[i-1]+Math.hypot(X[i]-X[i-1],Y[i]-Y[i-1]);
    double top=0,xc=0;for(int i=0;i<n;i++)if(Y[i]>top){top=Y[i];xc=X[i];}
    double[] size=new double[n];
    for(int i=0;i<n;i++){
      double r=99;
      if(i>1&&i<n-2){double dx=d(X,i),dy=d(Y,i),xx=X[i+1]-2*X[i]+X[i-1],yy=Y[i+1]-2*Y[i]+Y[i-1];r=Math.pow(dx*dx+dy*dy,1.5)/Math.max(1e-9,Math.abs(dx*yy-dy*xx));}
      double off=X[i]-xc,wide=.035+.05*Math.max(0,off<0?-off-.6:off-1.2);
      size[i]=Math.max(fine,Math.min(Math.min(.16*r,wide),.2));
    }
    // The size may change by a fifth per point only.
    for(int i=1;i<n;i++)size[i]=Math.min(size[i],size[i-1]+.10*(s[i]-s[i-1]));
    for(int i=n-2;i>=0;i--)size[i]=Math.min(size[i],size[i+1]+.10*(s[i+1]-s[i]));
    double[] c=new double[n];for(int i=1;i<n;i++)c[i]=c[i-1]+(s[i]-s[i-1])*.5*(1/size[i]+1/size[i-1]);
    int m=(int)Math.ceil(c[n-1])+1;double[] want=new double[m];
    double[][] cs=spline(c,s);
    int k=0;for(int i=0;i<m;i++){double v=c[n-1]*i/(m-1);while(k<n-2&&c[k+1]<v)k++;want[i]=v;}
    // Everything is a smooth function of the counted distance c, in which the new points are even.
    X=sample(c,X,want);Y=sample(c,Y,want);F=sample(c,F,want);
  }
  static double[][] spline(double[] x,double[] y){
    int n=x.length;double[] a=new double[n],b=new double[n],c=new double[n],r=new double[n];b[0]=b[n-1]=1;
    for(int i=1;i<n-1;i++){double h0=x[i]-x[i-1],h1=x[i+1]-x[i];a[i]=h0;b[i]=2*(h0+h1);c[i]=h1;r[i]=6*((y[i+1]-y[i])/h1-(y[i]-y[i-1])/h0);}
    for(int i=1;i<n;i++){double w=a[i]/b[i-1];b[i]-=w*c[i-1];r[i]-=w*r[i-1];}
    double[] m=new double[n];m[n-1]=r[n-1]/b[n-1];for(int i=n-2;i>=0;i--)m[i]=(r[i]-c[i]*m[i+1])/b[i];
    return new double[][]{m};
  }
  static double[] sample(double[] x,double[] y,double[] at){
    double[] m=spline(x,y)[0],o=new double[at.length];int k=0,n=x.length;
    for(int i=0;i<at.length;i++){while(k<n-2&&x[k+1]<at[i])k++;double h=x[k+1]-x[k],a=(x[k+1]-at[i])/h,b=(at[i]-x[k])/h;
      o[i]=a*y[k]+b*y[k+1]+((a*a*a-a)*m[k]+(b*b*b-b)*m[k+1])*h*h/6;}
    o[0]=y[0];o[at.length-1]=y[n-1];
    return o;
  }
  // The lip has reached the water: two pieces of the surface cross or come closer than a point's distance.
  boolean touch(){
    int n=X.length;boolean over=false;for(int i=1;i<n;i++)if(X[i]<X[i-1])over=true;if(!over)return false;
    for(int i=1;i<n;i++)for(int j=i+6;j<n;j++){
      double ds=.5*(Math.hypot(X[i]-X[i-1],Y[i]-Y[i-1])+Math.hypot(X[j]-X[j-1],Y[j]-Y[j-1]));
      double d=Math.hypot(X[i]-X[j],Y[i]-Y[j]);if(d>1.1*ds)continue;
      double len=0;for(int k=i+1;k<=j;k++)len+=Math.hypot(X[k]-X[k-1],Y[k]-Y[k-1]);
      if(len>8*d+6*ds)return true;
    }
    return false;
  }
  double mass(){double m=0;for(int i=1;i<X.length;i++)m+=(X[i]-X[i-1])*.5*(Y[i]+Y[i-1]);return m;}
  double energy(){ // half the integral of phi d psi along the surface, and the height
    contour(X,Y);double e=0;for(int i=1;i<X.length;i++){double dx=X[i]-X[i-1],dy=Y[i]-Y[i-1];
      double un=.5*((U[i]+U[i-1])*-dy+(V[i]+V[i-1])*dx);e+=.5*.5*(F[i]+F[i-1])*un+dx*(Y[i]*Y[i]+Y[i]*Y[i-1]+Y[i-1]*Y[i-1])/6;}
    return e;}
}
