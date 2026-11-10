// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFormData,readJson } from '../request';

describe('bounded JSON requests', () => {
  it('bounds multipart bytes without Content-Length and preserves valid forms',async()=>{
    const form=new FormData();form.set('displayName','Aluno');form.set('file',new File(['image'],'avatar.webp',{type:'image/webp'}));
    const request=new Request('http://localhost/api',{method:'POST',body:form});
    expect(request.headers.has('content-length')).toBe(false);
    await expect(readFormData(request.clone(),10)).rejects.toMatchObject({status:413});
    const parsed=await readFormData(request,4096);expect(parsed.get('displayName')).toBe('Aluno');expect((parsed.get('file') as File).size).toBe(5);
    await expect(readFormData(new Request('http://localhost/api',{method:'POST',body:'not a form',headers:{'content-type':'multipart/form-data; boundary=missing'}}),100)).rejects.toMatchObject({status:400});
  });
  it('rejects a chunked body that exceeds the real byte limit', async () => {
    const request = new Request('http://localhost/api', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'あ'.repeat(20) }) });
    await expect(readJson(request, 25)).rejects.toMatchObject({ status: 413 });
  });
  it('returns the size error even if cancelling an oversized stream never settles',async()=>{
    const body=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(40));},cancel(){return new Promise(()=>{});}});
    const request=new Request('http://localhost/api',{method:'POST',headers:{'content-type':'application/json'},body,duplex:'half'} as RequestInit);
    await expect(readJson(request,20)).rejects.toMatchObject({status:413});
  });
  it('rejects arrays, invalid JSON, other origins and non-JSON content', async () => {
    for (const [body, headers, status] of [
      ['[]', { 'content-type': 'application/json' }, 400],
      ['{', { 'content-type': 'application/json' }, 400],
      ['{}', { 'content-type': 'application/json', origin: 'http://attacker.invalid' }, 403],
      ['{}', { 'content-type': 'text/plain' }, 415],
    ] as const) await expect(readJson(new Request('http://localhost/api', { method: 'POST', headers, body }))).rejects.toMatchObject({ status });
  });
});
