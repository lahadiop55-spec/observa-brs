// =====================================================================
// Sub-bacias principais da Bacia do Rio Senegal (BRS)
// Agrupamento das unidades HydroBASINS nível 6 pela topologia de drenagem
// (campo NEXT_DOWN): cada sub-bacia = todas as unidades a montante do seu exutório.
// Autor: Serigne Abdou Ahad Mbacke Diop
// =====================================================================
var BACIA = ee.FeatureCollection('users/diopabdouahad93/Limite_Bacia');
var G = BACIA.geometry().simplify(1000);

// Unidades HydroBASINS nível 6 com mais da metade da área dentro da bacia
var HB = ee.FeatureCollection('WWF/HydroSHEDS/v1/Basins/hybas_6')
  .filterBounds(G)
  .map(function (f) {
    var frac = f.geometry().intersection(G, 1000).area(1000)
      .divide(f.geometry().area(1000));
    return f.set('frac', frac);
  })
  .filter(ee.Filter.gt('frac', 0.5));

// Exutórios (aproximados, sobre o curso principal de cada rio)
var EXUTORIOS = {
  Bafing: [-10.62, 13.45],  // Bafing a jusante de Manantali
  Bakoye: [-10.45, 13.62],  // Bakoye perto de Oualia
  Faleme: [-12.21, 14.46],  // Falémé em Kidira
  Bakel:  [-12.46, 14.90]   // Rio Senegal em Bakel
};
var idExut = {};
for (var k in EXUTORIOS) {
  idExut[k] = ee.Feature(HB.filterBounds(ee.Geometry.Point(EXUTORIOS[k])).first()).get('HYBAS_ID');
}

var CORES = ['#1b9e77', '#d95f02', '#7570b3', '#e7298a', '#66a61e'];
Map.centerObject(G, 6);

ee.Dictionary({
  topo: HB.reduceColumns(ee.Reducer.toList(2), ['HYBAS_ID', 'NEXT_DOWN']).get('list'),
  exut: ee.Dictionary(idExut)
}).evaluate(function (r, erro) {
  if (erro) { print('Erro', erro); return; }
  var pares = r.topo, ex = r.exut;
  print('Unidades HydroBASINS na bacia', pares.length, 'Exutórios', ex);

  // Traçado para montante (lado do cliente)
  function montante(id0) {
    var conj = [id0], mudou = true;
    while (mudou) {
      mudou = false;
      pares.forEach(function (p) {
        if (conj.indexOf(p[1]) >= 0 && conj.indexOf(p[0]) < 0) { conj.push(p[0]); mudou = true; }
      });
    }
    return conj;
  }
  function menos(a, b) { return a.filter(function (x) { return b.indexOf(x) < 0; }); }

  var bafing = montante(ex.Bafing);
  var bakoye = menos(montante(ex.Bakoye), bafing);
  var faleme = montante(ex.Faleme);
  var alto = menos(menos(menos(montante(ex.Bakel), bafing), bakoye), faleme);
  print('IDs Bafing', bafing, 'IDs Bakoye', bakoye, 'IDs Falémé', faleme, 'IDs Alto Senegal', alto);

  function dissolver(ids) {
    return HB.filter(ee.Filter.inList('HYBAS_ID', ids)).geometry().intersection(G, 1000).dissolve(1000);
  }
  var gBafing = dissolver(bafing), gBakoye = dissolver(bakoye),
      gFaleme = dissolver(faleme), gAlto = dissolver(alto);
  var gVale = G.difference(gBafing.union(gBakoye, 1000).union(gFaleme, 1000).union(gAlto, 1000), 1000);

  function feicao(geom, nome, ordem, descr) {
    return ee.Feature(geom, {nome: nome, ordem: ordem, descricao: descr,
      area_km2: geom.area(1000).divide(1e6).round()});
  }
  var SUB = ee.FeatureCollection([
    feicao(gBafing, 'Bafing', 1, 'Alto curso do Bafing (Fouta Djallon), inclui o reservatório de Manantali'),
    feicao(gBakoye, 'Bakoye', 2, 'Bakoye e Baoulé, até a confluência com o Bafing em Bafoulabé'),
    feicao(gFaleme, 'Falémé', 3, 'Falémé até Kidira, fronteira Senegal–Mali'),
    feicao(gAlto, 'Alto Senegal (Bafoulabé–Bakel)', 4, 'Rio Senegal entre Bafoulabé e Bakel, inclui Kolimbiné e Karakoro'),
    feicao(gVale, 'Vale e Delta do Senegal', 5, 'A jusante de Bakel: vale, Gorgol, lago de Guiers e delta até Saint-Louis')
  ]);
  print('Sub-bacias', SUB.select(['nome', 'area_km2']));

  for (var i = 0; i < 5; i++) {
    Map.addLayer(SUB.filter(ee.Filter.eq('ordem', i + 1)), {color: CORES[i]}, 'Sub-bacia ' + (i + 1));
  }
  Map.addLayer(HB.style({color: '555555', fillColor: '00000000', width: 0.5}), {}, 'HydroBASINS nível 6');
  Map.addLayer(ee.FeatureCollection('WWF/HydroSHEDS/v1/FreeFlowingRivers')
    .filterBounds(G).filter(ee.Filter.lte('RIV_ORD', 5)), {color: '0000ff'}, 'Rios (HydroSHEDS)');
  for (var e in EXUTORIOS) Map.addLayer(ee.Geometry.Point(EXUTORIOS[e]), {color: 'red'}, 'Exutório ' + e);

  // Exportação para o projeto Cloud (lido pelo app)
  Export.table.toAsset({
    collection: SUB,
    description: 'BRS_Subbacias',
    assetId: 'projects/project-4802bd60-1920-4325-9f8/assets/BRS_Subbacias'
  });
});
