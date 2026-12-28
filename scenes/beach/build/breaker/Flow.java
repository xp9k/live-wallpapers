// Step 2 of the library: the blow, the splash and the bore. Free-surface Navier-Stokes in a vertical section: particles carry the water,
// a grid makes it incompressible (APIC, Jiang 2015; cut cells along the ground, Batty 2007). Begins with the water of Bem.java shortly before the
// lip lands. java Flow.java <folder of .wave> <case> <seed> <cells per height> <file> [time before contact in sqrt(H/g)] [time of the end, same units]
import java.io.*;import java.nio.file.*;import java.util.*;import java.util.zip.*;
public class Flow{
  static double[] sx,sy,su,sv,kx,ky,kf;static double slope,shelf,flat,L,H0;
  static double ground(double x){return -Math.max(shelf,1-Math.max(0,x-flat)*slope);}
  static int nx,ny;static double dx,x0,y0;
  static float[] u,v,mu,mv,rho,press;static float[] wu,wv;static byte[] fluid;
  static int n;static float[] px,py,pu,pv,c00,c01,c10,c11,air;
  static int I(int i,int j){return j*(nx+1)+i;}
  public static void main(String[] a)throws Exception{
    String dir=a[0],name=a[1];int seed=Integer.parseInt(a[2]);int per=Integer.parseInt(a[3]);double early=a.length>5?Double.parseDouble(a[5]):.45;
    Random dice=new Random(seed*7919L+name.hashCode());
    List<double[][]> frames=new ArrayList<>();List<Double> when=new ArrayList<>();double Hb=0;
    try(DataInputStream in=new DataInputStream(new BufferedInputStream(Files.newInputStream(Path.of(dir,name+".wave"))))){
      H0=in.readDouble();slope=in.readDouble();shelf=in.readDouble();flat=in.readDouble();L=in.readDouble();
      while(true){int m,k;try{m=in.readInt();}catch(EOFException e){break;}k=in.readInt();double t=in.readDouble();double[][] f=new double[7][];
        for(int q=0;q<4;q++)f[q]=new double[m];for(int q=4;q<7;q++)f[q]=new double[k];
        for(int i=0;i<m;i++)for(int q=0;q<4;q++)f[q][i]=in.readDouble();for(int i=0;i<k;i++)for(int q=4;q<7;q++)f[q][i]=in.readDouble();
        double top=0;for(double y:f[1])top=Math.max(top,y);Hb=Math.max(Hb,top);frames.add(f);when.add(t);}
    }
    double unit=Math.sqrt(Hb),contact=when.get(when.size()-1);int pick=when.size()-1;while(pick>0&&when.get(pick)>contact-early*unit)pick--;
    double[][] f=frames.get(pick);double t=when.get(pick)-contact;
    sx=f[0];sy=f[1];su=f[2];sv=f[3];
    // The contour against the clock with the velocity u - i v at its points: ground and walls from the potential along them.
    int m=sx.length,k=f[4].length,s0=0;while(s0<k&&!(f[4][s0]<1e-9&&s0>5))s0++;int M=m+k;
    double[] zx=new double[M],zy=new double[M],zu=new double[M],zv=new double[M];
    for(int i=0;i<M;i++){boolean g=i<s0,s=i>=s0&&i<s0+m;int q=s?m-1-(i-s0):g?i:i-m;zx[i]=s?sx[q]:f[4][q];zy[i]=s?sy[q]:f[5][q];}
    for(int q=0;q<k;q++){int i=q<s0?q:q+m;int b=Math.max(0,q-1),e=Math.min(k-1,q+1);if(q>=s0){b=q;e=q;}
      double ex=f[4][e]-f[4][b],ey=f[5][e]-f[5][b],d=ex*ex+ey*ey,p=f[6][e]-f[6][b];if(d>0&&!(zx[i]>L-1e-6)&&Math.abs(ey)<Math.abs(ex)){zu[i]=p*ex/d;zv[i]=p*ey/d;}}
    for(int i=0;i<m;i++){zu[s0+m-1-i]=su[i];zv[s0+m-1-i]=sv[i];}
    dx=Hb/per;double crest=0;for(int i=0;i<m;i++)if(sy[i]>=crest){crest=sy[i];x0=sx[i];}
    double from=Math.max(0,x0-9),to=x0+12.5;x0=from;nx=(int)((to-from)/dx);y0=ground(from)-2*dx;ny=(int)((Hb*2.3-y0)/dx);
    int size=(nx+1)*(ny+1);u=new float[size];v=new float[size];mu=new float[size];mv=new float[size];rho=new float[size];press=new float[size];wu=new float[size];wv=new float[size];fluid=new byte[size];
    for(int j=0;j<=ny;j++)for(int i=0;i<=nx;i++){
      double x=x0+i*dx,y=y0+j*dx;
      wu[I(i,j)]=(float)(i==0||i==nx?0:clamp((y+dx-ground(x))/dx));
      double ga=ground(x),gb=ground(x+dx),lo=Math.min(ga,gb),hi=Math.max(ga,gb);
      wv[I(i,j)]=(float)(j==0||j==ny?0:hi-lo<1e-9?(y>hi?1:0):clamp((y-lo)/(hi-lo)));
    }
    // Four particles in every cell below the surface.
    float[][] list=new float[4][1<<16];n=0;
    for(int j=0;j<ny;j++)for(int i=0;i<nx;i++)for(int q=0;q<4;q++){
      double x=x0+(i+((q&1)+.15+.7*dice.nextDouble())*.5)*dx,y=y0+(j+((q>>1)+.15+.7*dice.nextDouble())*.5)*dx;
      boolean calm=x>L-.3; // the ground goes on behind the wall of the first solver
      if(y<ground(x)||(calm?y>0:!inside(zx,zy,x,y)))continue;
      if(n==list[0].length)for(int r=0;r<4;r++)list[r]=Arrays.copyOf(list[r],n*2);
      double[] w=calm?new double[2]:cauchy(zx,zy,zu,zv,x,y);double noise=.02;
      list[0][n]=(float)x;list[1][n]=(float)y;list[2][n]=(float)(w[0]+noise*unit*(dice.nextGaussian()*.5));list[3][n]=(float)(w[1]+noise*unit*(dice.nextGaussian()*.5));n++;
    }
    px=Arrays.copyOf(list[0],n);py=Arrays.copyOf(list[1],n);pu=Arrays.copyOf(list[2],n);pv=Arrays.copyOf(list[3],n);c00=new float[n];c01=new float[n];c10=new float[n];c11=new float[n];air=new float[n];
    System.out.printf(Locale.ROOT,"%s seed %d: H %.3f grid %dx%d particles %d start %.2f%n",name,seed,Hb,nx,ny,n,t/unit);
    try(DataOutputStream out=new DataOutputStream(new BufferedOutputStream(new GZIPOutputStream(Files.newOutputStream(Path.of(a[4])),1<<16)))){
      out.writeDouble(Hb);out.writeDouble(dx);out.writeDouble(x0);out.writeDouble(y0);out.writeInt(nx);out.writeInt(ny);out.writeDouble(slope);out.writeDouble(shelf);out.writeDouble(flat);
      double shown=-99,every=.12*unit;long clock=System.nanoTime();int steps=0,rounds=0;
      grid();
      if(a.length>6&&a[6].equals("look"))for(int q=0;q<3;q++){look("before "+q,unit);step(.002*unit,unit,Hb);look("after "+q,unit);}
      double until=a.length>6&&!a[6].equals("look")?Double.parseDouble(a[6]):14.6;
      while(t<until*unit){
        if(t-shown>=every){
          shown=t;out.writeInt(1);out.writeDouble(t/unit);
          float[] A=new float[size],W=new float[size];
          for(int p=0;p<n;p++)splat(A,W,p);
          byte[] row=new byte[nx*ny];for(int j=0;j<ny;j++)for(int i=0;i<nx;i++)row[j*nx+i]=(byte)Math.min(255,(int)(rho[I(i,j)]*160));out.write(row);
          for(int j=0;j<ny;j++)for(int i=0;i<nx;i++)row[j*nx+i]=(byte)(W[I(i,j)]>1e-4?Math.min(255,(int)(255*A[I(i,j)]/W[I(i,j)])):0);out.write(row);
          for(int j=0;j<ny;j++)for(int i=0;i<nx;i++)row[j*nx+i]=(byte)Math.max(0,Math.min(255,128+(int)(40*u[I(i,j)]/unit)));out.write(row);
        }
        double fast=.2;for(int p=0;p<n;p++)fast=Math.max(fast,Math.abs(pu[p])+Math.abs(pv[p]));
        double dt=Math.min(.04*unit,2.*dx/fast);
        int now=step(dt,unit,Hb);rounds+=now;t+=dt;steps++;
        if(steps%200==0){double e=0,q=0;for(int p=0;p<n;p++){e+=.5*(pu[p]*pu[p]+pv[p]*pv[p])+py[p];q=Math.max(q,pu[p]);}System.out.printf(Locale.ROOT,"  tau %.2f dt %.4f rounds %d fast %.2f energy %.5f, %.1f s%n",t/unit,dt/unit,now,q/unit,e/n,(System.nanoTime()-clock)/1e9);}
      }
      out.writeInt(0);
      double e=0;for(int p=0;p<n;p++)e+=.5*(pu[p]*pu[p]+pv[p]*pv[p])+py[p];
      System.out.printf(Locale.ROOT,"%s seed %d done: %d steps, %d rounds, %.0f s%n",name,seed,steps,rounds,(System.nanoTime()-clock)/1e9);
    }
  }
  static void look(String s,double unit){int b=0;double m=0;for(int p=0;p<n;p++){double f=Math.hypot(pu[p],pv[p]);if(f>m){m=f;b=p;}}int i=(int)((px[b]-x0)/dx),j=(int)((py[b]-y0)/dx),q=I(i,j);
    System.out.printf(Locale.ROOT,"%s fast %.2f at %.3f %.3f (ground %.3f) rho %.2f %.2f %.2f %.2f %.2f fluid %d w %.2f %.2f %.2f %.2f p %.4f %.4f%n",s,m/unit,px[b],py[b],ground(px[b]),rho[q],rho[q-1],rho[q+1],rho[q-nx-1],rho[q+nx+1],fluid[q],wu[q],wu[q+1],wv[q],wv[q+nx+1],press[q],pv[b]);}
  static double clamp(double v){return Math.max(0,Math.min(1,v));}
  static boolean inside(double[] zx,double[] zy,double x,double y){
    boolean in=false;for(int i=0,j=zx.length-1;i<zx.length;j=i++)if((zy[i]>y)!=(zy[j]>y)&&x<(zx[j]-zx[i])*(y-zy[i])/(zy[j]-zy[i])+zx[i])in=!in;return in;
  }
  // The velocity inside from that along the edge: it is analytic too.
  static double[] cauchy(double[] zx,double[] zy,double[] zu,double[] zv,double x,double y){
    double re=0,im=0;int M=zx.length;
    for(int j=0;j<M;j++){
      int k=j+1==M?0:j+1;double ax=zx[j]-x,ay=zy[j]-y,cx=zx[k]-x,cy=zy[k]-y;
      double lr=.5*Math.log((cx*cx+cy*cy)/(ax*ax+ay*ay)),li=Math.atan2(ax*cy-ay*cx,ax*cx+ay*cy);
      double ex=zx[k]-zx[j],ey=zy[k]-zy[j],q=1/(ex*ex+ey*ey);
      double pr=(cx*ex+cy*ey)*q,pi=(cy*ex-cx*ey)*q,qr=(ax*ex+ay*ey)*q,qi=(ay*ex-ax*ey)*q;
      double g=pr*lr-pi*li-1,h=pr*li+pi*lr,g1=1-(qr*lr-qi*li),h1=-(qr*li+qi*lr);
      double wr=zu[j],wi=-zv[j],xr=zu[k],xi=-zv[k];
      re+=g*wr-h*wi+g1*xr-h1*xi;im+=g*wi+h*wr+g1*xi+h1*xr;
    }
    double r=im/(2*Math.PI),i=-re/(2*Math.PI); // divided by 2 pi i
    return new double[]{r,-i};
  }
  static void splat(float[] A,float[] W,int p){
    double gx=(px[p]-x0)/dx-.5,gy=(py[p]-y0)/dx-.5;int i=(int)Math.floor(gx),j=(int)Math.floor(gy);float fx=(float)(gx-i),fy=(float)(gy-j);
    for(int b=0;b<2;b++)for(int c=0;c<2;c++){int ii=i+c,jj=j+b;if(ii<0||jj<0||ii>=nx||jj>=ny)continue;float w=(c==0?1-fx:fx)*(b==0?1-fy:fy);W[I(ii,jj)]+=w;A[I(ii,jj)]+=w*air[p];}
  }
  // Water of the particles to the grid.
  static void grid(){
    Arrays.fill(u,0);Arrays.fill(v,0);Arrays.fill(mu,0);Arrays.fill(mv,0);Arrays.fill(rho,0);Arrays.fill(fluid,(byte)0);
    float d=(float)dx;
    for(int p=0;p<n;p++){
      float gx=(float)((px[p]-x0)/dx),gy=(float)((py[p]-y0)/dx);
      fluid[I((int)gx,(int)gy)]=1;
      float hy=gy-.5f;int i=(int)Math.floor(gx),j=(int)Math.floor(hy);float fx=gx-i,fy=hy-j;
      for(int b=0;b<2;b++)for(int c=0;c<2;c++){int jj=j+b;if(jj<0)continue;float w=(c==0?1-fx:fx)*(b==0?1-fy:fy);int q=I(i+c,jj);mu[q]+=w;u[q]+=w*(pu[p]+c00[p]*(c-fx)*d+c01[p]*(b-fy)*d);}
      float hx=gx-.5f;i=(int)Math.floor(hx);j=(int)Math.floor(gy);fx=hx-i;fy=gy-j;
      for(int b=0;b<2;b++)for(int c=0;c<2;c++){int ii=i+c;if(ii<0||ii>nx)continue;float w=(c==0?1-fx:fx)*(b==0?1-fy:fy);int q=I(ii,j+b);mv[q]+=w;v[q]+=w*(pv[p]+c10[p]*(c-fx)*d+c11[p]*(b-fy)*d);}
      i=(int)Math.floor(hx);j=(int)Math.floor(hy);fx=hx-i;fy=hy-j;
      for(int b=0;b<2;b++)for(int c=0;c<2;c++){int ii=i+c,jj=j+b;if(ii<0||jj<0)continue;rho[I(ii,jj)]+=.25f*(c==0?1-fx:fx)*(b==0?1-fy:fy);}
    }
    for(int q=0;q<u.length;q++){if(mu[q]>1e-6f)u[q]/=mu[q];if(mv[q]>1e-6f)v[q]/=mv[q];}
    // A thin rest of a cell above the ground may hold no particle by chance: it is water as long as the cell above is.
    for(int j=0;j<ny-1;j++)for(int i=0;i<nx;i++){int q=I(i,j);if(fluid[q]==0&&fluid[q+nx+1]==1&&wv[q+nx+1]>0&&y0+j*dx<ground(x0+(i+.5)*dx)+.05*dx)fluid[q]=1;}
    // Cells cut by the ground hold less.
    for(int j=0;j<ny;j++)for(int i=0;i<nx;i++){int q=I(i,j);if(fluid[q]==0&&rho[q]<.05f)continue;double part=clamp((y0+(j+1)*dx-ground(x0+(i+.5)*dx))/dx);
      double h=(y0+(j+.5)*dx-ground(x0+(i+.5)*dx))/dx;if(h>=1||part<=.02)continue; // share of the weights around this cell that lies in the water
      double near=h>0?.5+h-.5*h*h:.5*(1+h)*(1+h);rho[q]=(float)Math.min(rho[q]/Math.max(.2,near),h>-.3?1.5:1);}
  }
  static double[] diag,ax,ay,pre,r,z,s,as,ps;
  static int step(double dt,double unit,double Hb){
    int size=u.length;
    grid();
    for(int q=0;q<size;q++)if(mv[q]>1e-6f)v[q]-=dt;
    if(diag==null){diag=new double[size];ax=new double[size];ay=new double[size];pre=new double[size];r=new double[size];z=new double[size];s=new double[size];as=new double[size];ps=new double[size];}
    Arrays.fill(diag,0);Arrays.fill(ax,0);Arrays.fill(ay,0);Arrays.fill(r,0);
    int W=nx+1;double k=dt/dx;
    // rho of a cell stands for the distance to the surface, which lies where it is one half.
    for(int j=1;j<ny-1;j++)for(int i=0;i<nx;i++){
      int q=I(i,j);if(fluid[q]==0)continue;
      double sum=0;
      if(i>0){double w=wu[q];if(w>0)sum+=fluid[q-1]==1?w:w/theta(rho[q],rho[q-1]);}
      if(i<nx-1){double w=wu[q+1];if(w>0){if(fluid[q+1]==1){sum+=w;ax[q]=-w*k;}else sum+=w/theta(rho[q],rho[q+1]);}}
      {double w=wv[q];if(w>0)sum+=fluid[q-W]==1?w:w/theta(rho[q],rho[q-W]);}
      {double w=wv[q+W];if(w>0){if(fluid[q+W]==1){sum+=w;ay[q]=-w*k;}else sum+=w/theta(rho[q],rho[q+W]);}}
      if(sum<=1e-6){fluid[q]=2;continue;}
      diag[q]=sum*k;
      double div=wu[q+1]*u[q+1]-wu[q]*u[q]+wv[q+W]*v[q+W]-wv[q]*v[q];
      // Where the particles have come too close together the water spreads again.
      double dense=Math.max(0,rho[q]-1.02);r[q]=-div+Math.min(.5,dense)*dx/(.25*unit);
    }
    // Conjugate gradients with an incomplete factor (Bridson 2015).
    double most=0;
    for(int j=1;j<ny-1;j++)for(int i=0;i<nx;i++){int q=I(i,j);if(diag[q]==0)continue;
      double lx=i>0?ax[q-1]*pre[q-1]:0,ly=ay[q-W]*pre[q-W];
      double e=diag[q]-lx*lx-ly*ly-.97*((i>0?ax[q-1]*ay[q-1]*pre[q-1]*pre[q-1]:0)+ay[q-W]*ax[q-W]*pre[q-W]*pre[q-W]);
      if(e<.25*diag[q])e=diag[q];pre[q]=1/Math.sqrt(e);most=Math.max(most,Math.abs(r[q]));}
    for(int q=0;q<size;q++){if(diag[q]==0){pre[q]=0;ps[q]=0;}else ps[q]=press[q];}
    // The last pressure is a good beginning.
    mul(ps,as);for(int q=0;q<size;q++)r[q]=diag[q]==0?0:r[q]-as[q];
    apply(r,z);System.arraycopy(z,0,s,0,size);double sigma=dot(z,r);int round=0;
    for(;round<400;round++){
      mul(s,as);double d=dot(s,as);if(d<=0)break;double al=sigma/d;double worst=0;
      for(int q=0;q<size;q++)if(diag[q]!=0){ps[q]+=al*s[q];r[q]-=al*as[q];worst=Math.max(worst,Math.abs(r[q]));}
      if(worst<2e-4*Math.max(.05,unit))break;
      apply(r,z);double next=dot(z,r),be=next/sigma;sigma=next;for(int q=0;q<size;q++)s[q]=diag[q]==0?0:z[q]+be*s[q];
    }
    for(int q=0;q<size;q++)press[q]=(float)ps[q];
    boolean[] known=new boolean[size],knownV=new boolean[size];
    for(int j=1;j<ny;j++)for(int i=1;i<nx;i++){int q=I(i,j);
      boolean a=diag[q]!=0,b=diag[q-1]!=0;
      if((a||b)&&wu[q]>0){double g=a&&b?ps[q]-ps[q-1]:a?ps[q]/theta(rho[q],rho[q-1]):-ps[q-1]/theta(rho[q-1],rho[q]);u[q]-=k*g;known[q]=true;}}
    for(int j=1;j<ny;j++)for(int i=0;i<nx;i++){int q=I(i,j);
      boolean a=diag[q]!=0,b=diag[q-W]!=0;
      if((a||b)&&wv[q]>0){double g=a&&b?ps[q]-ps[q-W]:a?ps[q]/theta(rho[q],rho[q-W]):-ps[q-W]/theta(rho[q-W],rho[q]);v[q]-=k*g;knownV[q]=true;}}
    spread(u,known);spread(v,knownV);
    for(int j=0;j<=ny;j++){u[I(0,j)]=0;u[I(nx,j)]=0;}
    float d=(float)dx;double keep=Math.exp(-dt/(6.5*unit));
    for(int p=0;p<n;p++){
      // Midpoint rule through the field.
      double ua=at(u,px[p],py[p]-.5*dx),va=at(v,px[p]-.5*dx,py[p]);
      double mx=px[p]+.5*dt*ua,my=py[p]+.5*dt*va;ua=at(u,mx,my-.5*dx);va=at(v,mx-.5*dx,my);
      gather(p,d);
      double spin=Math.abs(c01[p]-c10[p])*unit,qx=(px[p]-x0)/dx,qy=(py[p]-y0)/dx;float den=rho[I((int)qx,(int)qy)];
      // White water: strong eddies near the surface draw air in, bubbles leave again.
      double born=clamp((spin-2)/5)*clamp((1.05-den)/.35)*12/unit;
      air[p]=(float)(1-(1-air[p]*keep)*Math.exp(-dt*born));
      double x=px[p]+dt*ua,y=py[p]+dt*va,g=ground(x)+.02*dx;
      if(y<g){y=g+.05*dx*Math.random();}
      x=Math.max(x0+.02*dx,Math.min(x0+(nx-.02)*dx,x));y=Math.min(y0+(ny-1.1)*dx,Math.max(y0+1.01*dx,y));
      px[p]=(float)x;py[p]=(float)y;
    }
    // Neighbours share their air.
    if(true){float[] A=as2==null?as2=new float[size]:as2,B=bs2==null?bs2=new float[size]:bs2;Arrays.fill(A,0);Arrays.fill(B,0);for(int p=0;p<n;p++)splat(A,B,p);
      float mixA=(float)(1-Math.exp(-dt*3/unit));for(int p=0;p<n;p++){int q=I(Math.min(nx-1,(int)((px[p]-x0)/dx)),Math.min(ny-1,(int)((py[p]-y0)/dx)));if(B[q]>1e-4f)air[p]+=mixA*(A[q]/B[q]-air[p]);}}
    return round;
  }
  static float[] as2,bs2;
  static double theta(double in,double out){ // share of the way to the next cell where the surface lies
    double a=Math.max(.5,Math.min(1,in))-.45,b=.5-Math.min(.45,out);return Math.max(.12,Math.min(1,a/(a+b)*1.25));
  }
  static double dot(double[] a,double[] b){double m=0;for(int q=0;q<a.length;q++)m+=a[q]*b[q];return m;}
  static void mul(double[] a,double[] o){int W=nx+1;
    for(int j=1;j<ny-1;j++)for(int i=0;i<nx;i++){int q=j*W+i;if(diag[q]==0){o[q]=0;continue;}o[q]=diag[q]*a[q]+ax[q]*a[q+1]+(i>0?ax[q-1]*a[q-1]:0)+ay[q]*a[q+W]+ay[q-W]*a[q-W];}}
  static double[] mid;
  static void apply(double[] b,double[] o){int W=nx+1;if(mid==null)mid=new double[b.length];
    for(int j=1;j<ny-1;j++)for(int i=0;i<nx;i++){int q=j*W+i;if(diag[q]==0){mid[q]=0;continue;}mid[q]=(b[q]-(i>0?ax[q-1]*pre[q-1]*mid[q-1]:0)-ay[q-W]*pre[q-W]*mid[q-W])*pre[q];}
    for(int j=ny-2;j>=1;j--)for(int i=nx-1;i>=0;i--){int q=j*W+i;if(diag[q]==0){o[q]=0;continue;}o[q]=(mid[q]-ax[q]*pre[q]*o[q+1]-ay[q]*pre[q]*o[q+W])*pre[q];}}
  static void spread(float[] f,boolean[] known){int W=nx+1;int[] edge=new int[f.length];
    for(int round=0;round<5;round++){int m=0;for(int j=1;j<ny;j++)for(int i=1;i<nx;i++){int q=j*W+i;if(!known[q]&&(known[q-1]||known[q+1]||known[q-W]||known[q+W]))edge[m++]=q;}
      for(int e=0;e<m;e++){int q=edge[e];float s=0;int c=0;if(known[q-1]){s+=f[q-1];c++;}if(known[q+1]){s+=f[q+1];c++;}if(known[q-W]){s+=f[q-W];c++;}if(known[q+W]){s+=f[q+W];c++;}f[q]=s/c;}
      for(int e=0;e<m;e++)known[edge[e]]=true;}
    for(int q=0;q<f.length;q++)if(!known[q])f[q]=0;
  }
  static double at(float[] f,double x,double y){double gx=(x-x0)/dx,gy=(y-y0)/dx;int i=Math.max(0,Math.min(nx-1,(int)Math.floor(gx))),j=Math.max(0,Math.min(ny-1,(int)Math.floor(gy)));double fx=clamp(gx-i),fy=clamp(gy-j);int q=I(i,j),W=nx+1;
    return (f[q]*(1-fx)+f[q+1]*fx)*(1-fy)+(f[q+W]*(1-fx)+f[q+W+1]*fx)*fy;}
  static void gather(int p,float d){
    double gx=(px[p]-x0)/dx,gy=(py[p]-y0)/dx-.5;int i=(int)Math.floor(gx),j=Math.max(0,(int)Math.floor(gy)),W=nx+1;float fx=(float)(gx-i),fy=(float)clamp(gy-j);int q=I(i,j);
    float a=u[q],b=u[q+1],c=u[q+W],e=u[q+W+1];pu[p]=(a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+e*fx)*fy;c00[p]=((b-a)*(1-fy)+(e-c)*fy)/d;c01[p]=((c-a)*(1-fx)+(e-b)*fx)/d;
    gx=(px[p]-x0)/dx-.5;gy=(py[p]-y0)/dx;i=Math.max(0,(int)Math.floor(gx));j=(int)Math.floor(gy);fx=(float)clamp(gx-i);fy=(float)(gy-j);q=I(i,j);
    a=v[q];b=v[q+1];c=v[q+W];e=v[q+W+1];pv[p]=(a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+e*fx)*fy;c10[p]=((b-a)*(1-fy)+(e-c)*fy)/d;c11[p]=((c-a)*(1-fx)+(e-b)*fx)/d;
  }
}
