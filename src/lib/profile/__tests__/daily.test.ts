import { describe, expect, it } from 'vitest';
import { activityDay, streakFromDays, isRecentlyOnline } from '../daily';
import { cropRectangle } from '../crop';
describe('Daily activity and crop geometry', () => {
  it('uses midnight in Bahia rather than UTC or a rolling 24 hour window', () => {
    expect(activityDay('2026-11-04T02:59:59Z')).toBe('2026-11-03');
    expect(activityDay('2026-11-04T03:00:00Z')).toBe('2026-11-04');
    expect(streakFromDays(['2026-11-03','2026-11-04','2026-11-04'],new Date('2026-11-05T10:00:00Z'))).toEqual({current:2,longest:2,today:false});
    expect(streakFromDays(['2026-11-03','2026-11-04'],new Date('2026-11-06T10:00:00Z')).current).toBe(0);
  });
  it('expires online presence instead of keeping a logged-in session online forever', () => {
    expect(isRecentlyOnline('2026-11-04T10:00:00Z',Date.parse('2026-11-04T10:02:00Z'))).toBe(true);
    expect(isRecentlyOnline('2026-11-04T10:00:00Z',Date.parse('2026-11-04T10:03:00Z'))).toBe(false);
  });
  it('keeps cropped areas within wide and portrait sources at every zoom and edge', () => {
    for (const [width,height] of [[4000,1200],[800,2000]]) for(const zoom of [1,2,3]) for(const x of [0,50,100]) {
      const crop=cropRectangle(width,height,5,{x,y:100,zoom});
      expect(crop.width/crop.height).toBeCloseTo(5);
      expect(crop.x).toBeGreaterThanOrEqual(0); expect(crop.y).toBeGreaterThanOrEqual(0);
      expect(crop.x+crop.width).toBeLessThanOrEqual(width+.001); expect(crop.y+crop.height).toBeLessThanOrEqual(height+.001);
    }
  });
});
