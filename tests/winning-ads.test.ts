import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeMarketingMetricsSnapshots} from '../apps/web/src/marketing-metrics.ts';
import {normalizeWinningMetrics,defaultWinningMetrics} from '../apps/web/src/marketing-dashboard-config.ts';
import {rankWinningAds} from '../apps/web/src/winning-ads.ts';
const awarenessMetrics=normalizeWinningMetrics(['reach','cpm','clicks','cpc']);

test('ordena por alcance e desempata por CPM crescente sem usar conversões',()=>{
 const row={level:'ad',reach:900,impressions:1000,spend:50};
 const snapshots=normalizeMarketingMetricsSnapshots([{provider:'meta_ads',clientId:'1',integrationId:'meta',performanceRows:[
  {...row,id:'1',spend:0},{...row,id:'2',results:25},{...row,id:'3',spend:20},
  {...row,id:'4',reach:950},{...row,id:'5',reach:999,level:'campaign'},
 ]}]);
 assert.deepEqual(rankWinningAds(snapshots,awarenessMetrics,true).map(item=>item.ad.id),['4','3','2','1']);
 assert.deepEqual(rankWinningAds(snapshots,defaultWinningMetrics,true).map(item=>item.ad.id),['2']);
 assert.equal(rankWinningAds(snapshots,defaultWinningMetrics,false).length,4);
});

test('normaliza preferências antigas, inválidas e duplicadas',()=>{
 assert.deepEqual(normalizeWinningMetrics(undefined),defaultWinningMetrics);
 assert.deepEqual(normalizeWinningMetrics(['reach','reach','invalid','cpm','clicks','cpc','ctr']),awarenessMetrics);
});
