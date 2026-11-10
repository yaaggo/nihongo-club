// @vitest-environment node
import {afterEach,describe,expect,it,vi} from 'vitest';
import {databaseFetch,observeRoute} from '../observability';
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe('request diagnostics',()=>{
  it('isolates concurrent query counts and never logs request secrets',async()=>{
    vi.stubEnv('APP_METRICS','1');
    vi.stubGlobal('fetch',vi.fn(async()=>new Response('secret body')));
    const output=vi.spyOn(console,'info').mockImplementation(()=>undefined);
    const a=observeRoute('board.save',async()=>{await databaseFetch('https://private.test/?token=secret',{headers:{authorization:'secret'}});return new Response(null,{status:409});});
    const b=observeRoute('duel.command',async()=>{await databaseFetch('https://private.test/');await databaseFetch('https://private.test/');return new Response(null);});
    await Promise.all([a(),b()]);
    const logs=output.mock.calls.map(([value])=>JSON.parse(value));
    expect(logs.find(log=>log.operation==='board.save')).toMatchObject({queries:1,status:409});
    expect(logs.find(log=>log.operation==='duel.command')).toMatchObject({queries:2,status:200});
    expect(JSON.stringify(logs)).not.toContain('secret');expect(JSON.stringify(logs)).not.toContain('private.test');
  });
});
