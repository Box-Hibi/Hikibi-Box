#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <commctrl.h>
#include <shobjidl.h>
#include <cstring>
#include <cmath>

namespace {
constexpr UINT_PTR hook=0x484218;
struct Controls {
  UINT created;
  void (*click)(unsigned);
  bool playing=false, liked=false, added=false;
  HICON icons[6]={};
  ~Controls(){for(auto icon:icons)if(icon)DestroyIcon(icon);}
};
HICON glyph(int id) {
  BITMAPV5HEADER h={}; h.bV5Size=sizeof(h); h.bV5Width=32; h.bV5Height=-32;
  h.bV5Planes=1; h.bV5BitCount=32; h.bV5Compression=BI_BITFIELDS;
  h.bV5RedMask=0x00ff0000;h.bV5GreenMask=0x0000ff00;h.bV5BlueMask=0x000000ff;h.bV5AlphaMask=0xff000000;
  void* raw=nullptr;
  auto color=CreateDIBSection(nullptr,reinterpret_cast<BITMAPINFO*>(&h),DIB_RGB_COLORS,&raw,nullptr,0);
  unsigned char maskBits[128]={};
  auto mask=CreateBitmap(32,32,1,1,maskBits);
  if(!color||!mask){if(color)DeleteObject(color);if(mask)DeleteObject(mask);return nullptr;}
  auto pixels=static_cast<unsigned*>(raw);
  for(int y=0;y<32;++y)for(int x=0;x<32;++x){
    const int u=id==1?31-x:x, v=std::abs(2*y-31);
    int r=(2*x-31)*(2*x-31)+(2*y-31)*(2*y-31);
    bool on=false;
    switch(id){
      case 0:on=(r>=560&&r<=790)||(v<=14&&std::abs(2*x-31)<=3)||(v<=3&&std::abs(2*x-31)<=14);break;
      case 1:case 3:on=v<21&&((u>=5&&u<22&&v*4<=(22-u)*5)||(u>=22&&u<=25));break;
      case 2:on=x>=7&&x<=26&&v*4<=(27-x)*5;break;
      case 4:on=v<=21&&((x>=7&&x<=12)||(x>=19&&x<=24));break;
      case 5:on=(x>=4&&x<=13&&std::abs(y-x-10)<=2)||(x>=12&&x<=28&&std::abs(x+y-35)<=2);break;
    }
    pixels[y*32+x]=on?(id==5?0xff64ecc0:0xffffffff):0;
  }
  ICONINFO info={};info.fIcon=TRUE;info.hbmColor=color;info.hbmMask=mask;
  auto icon=CreateIconIndirect(&info);DeleteObject(color);DeleteObject(mask);return icon;
}
bool sync(HWND w, Controls* c){
  ITaskbarList3* bar=nullptr;
  if(FAILED(CoCreateInstance(CLSID_TaskbarList,nullptr,CLSCTX_INPROC_SERVER,IID_PPV_ARGS(&bar))))return false;
  HRESULT result=bar->HrInit();
  if(SUCCEEDED(result)){
    THUMBBUTTON buttons[4]={};
    const wchar_t* tips[]={c->liked?L"Quitar de favoritos":L"Guardar en favoritos",L"Anterior",c->playing?L"Pausar":L"Reproducir",L"Siguiente"};
    for(unsigned i=0;i<4;i++){
      auto& b=buttons[i];b.dwMask=THB_ICON|THB_TOOLTIP|THB_FLAGS;b.iId=1801+i;
      b.hIcon=c->icons[i==0&&c->liked?5:i==2&&c->playing?4:i];b.dwFlags=THBF_ENABLED;
      lstrcpynW(b.szTip,tips[i],260);
    }
    result=c->added?bar->ThumbBarUpdateButtons(w,4,buttons):bar->ThumbBarAddButtons(w,4,buttons);
    if(SUCCEEDED(result))c->added=true;
  }
  bar->Release();return SUCCEEDED(result);
}
LRESULT CALLBACK proc(HWND w,UINT msg,WPARAM wp,LPARAM lp,UINT_PTR id,DWORD_PTR ref){
  auto c=reinterpret_cast<Controls*>(ref);
  if(msg==c->created){c->added=false;sync(w,c);}
  if(msg==WM_COMMAND&&HIWORD(wp)==THBN_CLICKED&&LOWORD(wp)>=1801&&LOWORD(wp)<=1804){
    c->click(LOWORD(wp)-1800);return 0;
  }
  if(msg==WM_NCDESTROY){RemoveWindowSubclass(w,proc,id);delete c;}
  return DefSubclassProc(w,msg,wp,lp);
}
}
extern "C" int hb18_toolbar(void* hwnd,int playing,int liked,void (*click)(unsigned)){
  HWND w=GetAncestor(static_cast<HWND>(hwnd),GA_ROOT);
  if(!w)return 0;
  DWORD_PTR ref=0;
  if(!GetWindowSubclass(w,proc,hook,&ref)){
    auto c=new Controls{};c->created=RegisterWindowMessageW(L"TaskbarButtonCreated");c->click=click;
    for(int i=0;i<6;i++)c->icons[i]=glyph(i);
    if(!SetWindowSubclass(w,proc,hook,reinterpret_cast<DWORD_PTR>(c))){delete c;return 0;}
    ref=reinterpret_cast<DWORD_PTR>(c);
  }
  auto c=reinterpret_cast<Controls*>(ref);c->playing=playing!=0;c->liked=liked!=0;
  return sync(w,c)?1:0;
}