// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ user: null as {id:string} | null, update: vi.fn(), media: vi.fn() }));
vi.mock('@/lib/auth/get-user', () => ({ getCurrentUser: async () => mocks.user }));
vi.mock('@/lib/db', () => ({ updateProfile: mocks.update }));
vi.mock('@/lib/profile/media', () => ({ saveProfileMedia: mocks.media }));
import { POST } from '@/app/api/profile/update/route';
beforeEach(() => { vi.clearAllMocks(); mocks.user={id:'owner'}; mocks.update.mockResolvedValue({id:'owner',display_name:'Sora',bio:'Estudando'}); mocks.media.mockResolvedValue('/compressed.webp'); });
describe('Profile editing authorization', () => {
  it('requires a session and never writes another user selected by the browser', async () => {
    mocks.user=null;
    expect((await POST(new Request('http://localhost/api/profile/update',{method:'POST',body:'{}'}))).status).toBe(401);
    expect(mocks.update).not.toHaveBeenCalled();
    mocks.user={id:'owner'};
    const response=await POST(new Request('http://localhost/api/profile/update',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId:'someone-else',displayName:'Sora',bio:'Estudando'})}));
    expect(response.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith('owner',{display_name:'Sora',bio:'Estudando'});
  });
  it('rejects overlong bios and display names before any write', async () => {
    for(const body of [{displayName:'A',bio:''},{displayName:'Sora',bio:'a'.repeat(241)}]) {
      expect((await POST(new Request('http://localhost/api/profile/update',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}))).status).toBe(400);
    }
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('prepares both images before saving one profile row, and can reset the banner', async () => {
    const body=new FormData(); body.set('displayName','Sora');body.set('bio','Uma bio');body.set('banner',new File(['webp'],'banner.webp',{type:'image/webp'}));
    const result=await POST(new Request('http://localhost/api/profile/update',{method:'POST',body}));
    expect(result.status).toBe(200);
    expect(mocks.media).toHaveBeenCalledWith('owner',expect.any(File),'banner',false);
    expect(mocks.update).toHaveBeenCalledWith('owner',{display_name:'Sora',bio:'Uma bio',banner_url:'/compressed.webp'});
    mocks.update.mockClear();
    const reset=new FormData();reset.set('displayName','Sora');reset.set('bio','');reset.set('resetBanner','1');
    await POST(new Request('http://localhost/api/profile/update',{method:'POST',body:reset}));
    expect(mocks.update).toHaveBeenCalledWith('owner',{display_name:'Sora',bio:'',banner_url:null});
  });
});
