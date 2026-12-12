// =====================================================================
// OBSERVA-BRS – Observatório da Água e da Vegetação da Bacia do Rio Senegal
// versão 0.2 (GEE App) – Precipitação (CHIRPS), Vegetação (NDVI MOD13A3) e
// Armazenamento de água terrestre (TWSa GRACE/GRACE-FO)
// Autor: Serigne Abdou Ahad Mbacke Diop – github.com/lahadiop55-spec/observa-brs
// DOI: 10.5281/zenodo.25109884
// =====================================================================

// ---------------------------------------------------------------------
// 1. Limites: bacia (asset) e sub-bacias (HydroBASINS nível 6)
// ---------------------------------------------------------------------
// Caminho do limite da bacia na conta users/diopabdouahad93 (ajuste se o nome for outro)
var ASSET_BACIA = 'users/diopabdouahad93/Limite_Bacia';
var BACIA = ee.FeatureCollection(ASSET_BACIA);
var GBACIA = BACIA.geometry();
// Máscara raster da bacia (evita o erro de recorte na projeção senoidal do MODIS)
var MASCARA_BACIA = ee.Image.constant(1).clip(GBACIA);

// Sub-bacias principais (geradas pelo script Abdou/Subbacias_BRS a partir do HydroBASINS)
var SUBP = ee.FeatureCollection('projects/project-4802bd60-1920-4325-9f8/assets/BRS_Subbacias');
var NOMES_SUB = ['Bafing', 'Bakoye', 'Falémé', 'Alto Senegal (Bafoulabé–Bakel)', 'Vale e Delta do Senegal'];
var NOME_BACIA = 'Bacia do Rio Senegal (inteira)';
var infoSub = {};   // nome -> {area, descricao}, preenchido ao iniciar
SUBP.reduceColumns(ee.Reducer.toList(3), ['nome', 'area_km2', 'descricao']).get('list')
  .evaluate(function (l) {
    (l || []).forEach(function (r) { infoSub[r[0]] = {area: r[1], descricao: r[2]}; });
  });

// Unidades HydroBASINS nível 6 (detalhe fino)
var SUB = ee.FeatureCollection('WWF/HydroSHEDS/v1/Basins/hybas_6')
  .filterBounds(GBACIA)
  .map(function (f) {
    var g = f.geometry().intersection(GBACIA, ee.ErrorMargin(1000));
    return f.setGeometry(g).set('area_km2', g.area(ee.ErrorMargin(1000)).divide(1e6));
  })
  .filter(ee.Filter.gt('area_km2', 3000));   // descarta fragmentos de borda

var INICIO = ee.Date('2003-01-01');

// ---------------------------------------------------------------------
// 2. Coleções mensais (banda 'valor', system:time_start = mês)
// ---------------------------------------------------------------------
// Precipitação: soma dos dias de cada mês civil (mm/mês)
var CHIRPS_D = ee.ImageCollection('UCSB-CHG/CHIRPS/DAILY').select('precipitation');
var ultimoDia = ee.Date(CHIRPS_D.filterDate('2024-01-01', '2100-01-01')
  .aggregate_max('system:time_start'));
var nMesesCh = ultimoDia.difference(INICIO, 'month').floor();   // só meses completos
var CHIRPS_M = ee.ImageCollection(ee.List.sequence(0, nMesesCh.subtract(1)).map(function (i) {
  var d = INICIO.advance(ee.Number(i), 'month');
  return CHIRPS_D.filterDate(d, d.advance(1, 'month')).sum().rename('valor')
    .set('system:time_start', d.millis());
}));

// Vegetação: NDVI mensal com filtro de qualidade (SummaryQA <= 1)
var NDVI_M = ee.ImageCollection('MODIS/061/MOD13A3')
  .filterDate(INICIO, '2100-01-01')
  .map(function (img) {
    return img.select('NDVI')
      .updateMask(img.select('SummaryQA').lte(1))
      .multiply(0.0001).rename('valor')
      .copyProperties(img, ['system:time_start']);
  });

// Armazenamento: TWSa atribuído ao mês pelo ponto médio da janela (cm)
var TWSA_M = ee.ImageCollection('NASA/GRACE/MASS_GRIDS_V04/MASCON_CRI')
  .select('lwe_thickness')
  .filterDate('2002-12-01', '2100-01-01')
  .map(function (img) {
    var t0 = ee.Number(img.get('system:time_start'));
    var t1 = ee.Number(img.get('system:time_end'));
    return img.rename('valor').set('system:time_start', t0.add(t1).divide(2));
  })
  .filter(ee.Filter.date(INICIO, '2100-01-01'));

// ---------------------------------------------------------------------
// 3. Configuração das variáveis
// ---------------------------------------------------------------------
var VARS = {
  'Precipitação (CHIRPS)': {
    col: CHIRPS_M, unid: 'mm/mês', escala: 5566, casas: 1,
    vis: {min: 0, max: 350, palette: ['ffffff', 'c6dbef', '6baed6', '2171b5', '08306b']}
  },
  'Vegetação (NDVI)': {
    col: NDVI_M, unid: 'NDVI', escala: 5000, casas: 3,
    vis: {min: 0, max: 0.8, palette: ['ffffe5', 'd9f0a3', '78c679', '238443', '004529']}
  },
  'Armazenamento de água (TWSa)': {
    col: TWSA_M, unid: 'cm', escala: 55660, casas: 1,
    vis: {min: -30, max: 30, palette: ['b2182b', 'ef8a62', 'f7f7f7', '67a9cf', '2166ac']}
  }
};
var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho',
             'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

var estado = {
  variavel: 'Armazenamento de água (TWSa)',
  ano: 2024, mes: 9,
  regiaoGeom: null, regiaoNome: NOME_BACIA,
  detalhe: 'Sub-bacia principal'
};

function fmt(x, casas) {
  return x.toFixed(casas).replace('.', ',');
}

// ---------------------------------------------------------------------
// 4. Interface
// ---------------------------------------------------------------------
var mapa = ui.Map();
mapa.setOptions('TERRAIN');
mapa.centerObject(BACIA, 6);
mapa.style().set('cursor', 'crosshair');

var titulo = ui.Label('OBSERVA-BRS',
  {fontSize: '22px', fontWeight: 'bold', color: '08306b', margin: '8px 8px 0 8px'});
var titulo2 = ui.Label('Observatório da Água e da Vegetação da Bacia do Rio Senegal',
  {fontSize: '15px', fontWeight: 'bold', margin: '0 8px 2px 8px'});
var subtitulo = ui.Label(
  'Precipitação (CHIRPS), vegetação (NDVI MODIS) e armazenamento de água terrestre ' +
  '(TWSa GRACE/GRACE-FO), de 2003 até o último mês disponível. ' +
  'Escolha a região na lista ou clique no mapa.',
  {fontSize: '12px', color: '555555', margin: '0 8px 8px 8px'});

var selVar = ui.Select({
  items: Object.keys(VARS), value: estado.variavel,
  onChange: function (v) { estado.variavel = v; atualizarTudo(); }
});
var anoAtual = new Date().getFullYear();
var anos = [];
for (var a = 2003; a <= anoAtual; a++) { anos.push(String(a)); }
var selAno = ui.Select({
  items: anos, value: String(estado.ano),
  onChange: function (v) { estado.ano = Number(v); atualizarMapa(); }
});
var selMes = ui.Select({
  items: MESES.map(function (m, i) { return {label: m, value: String(i + 1)}; }),
  value: String(estado.mes),
  onChange: function (v) { estado.mes = Number(v); atualizarMapa(); }
});
function escolherRegiao(nome) {
  estado.regiaoNome = nome;
  estado.regiaoGeom = (nome === NOME_BACIA) ? null :
    SUBP.filter(ee.Filter.eq('nome', nome)).geometry();
  atualizarTudo();
}
var selRegiao = ui.Select({
  items: [NOME_BACIA].concat(NOMES_SUB), value: NOME_BACIA,
  onChange: function (v) { if (v && v !== estado.regiaoNome) escolherRegiao(v); }
});
var selDetalhe = ui.Select({
  items: ['Sub-bacia principal', 'Unidade HydroBASINS (nível 6)'], value: estado.detalhe,
  onChange: function (v) { estado.detalhe = v; }
});
var btnBacia = ui.Button({
  label: 'Ver a bacia inteira',
  onClick: function () { selRegiao.setValue(NOME_BACIA, false); escolherRegiao(NOME_BACIA); }
});

var info = ui.Label('', {fontSize: '13px', whiteSpace: 'pre-wrap', margin: '8px'});
var painelLegenda = ui.Panel();
var painelGrafico = ui.Panel();
var nota = ui.Label(
  'Atenção: o TWSa tem resolução efetiva de cerca de 300 km; use-o na escala da bacia ' +
  'ou de sub-bacias grandes. O GRACE/GRACE-FO tem lacunas (por exemplo, jul/2017–mai/2018) ' +
  'e é publicado com 2 a 3 meses de atraso. Linha vermelha do gráfico: tendência linear indicativa.',
  {fontSize: '11px', color: '777777', margin: '8px'});
var creditos = ui.Label(
  'Dados: NASA JPL GRACE/GRACE-FO Mascon CRI RL06.3Mv04; MODIS MOD13A3 v6.1; CHIRPS 2.0. ' +
  'Desenvolvido por Serigne Abdou Ahad Mbacke Diop – DOI 10.5281/zenodo.25109884 – código: github.com/lahadiop55-spec/observa-brs',
  {fontSize: '11px', color: '777777', margin: '0 8px 8px 8px'});
creditos.setUrl('https://github.com/lahadiop55-spec/observa-brs');   // créditos com link para o GitHub

var btnSobre = ui.Button({
  label: 'Sobre os dados e a metodologia',
  style: {margin: '4px 8px'},
  onClick: function () { mostrar(painelSobre); }
});

var painelMonitor = ui.Panel({
  widgets: [
    titulo, titulo2, subtitulo, btnSobre,
    ui.Label('Variável', {fontWeight: 'bold', margin: '4px 8px'}), selVar,
    ui.Label('Mês do mapa', {fontWeight: 'bold', margin: '4px 8px'}),
    ui.Panel([selMes, selAno], ui.Panel.Layout.flow('horizontal')),
    ui.Label('Região', {fontWeight: 'bold', margin: '4px 8px'}), selRegiao,
    ui.Panel([ui.Label('Ao clicar no mapa, selecionar:', {fontSize: '12px', margin: '10px 4px 0 8px'}), selDetalhe],
      ui.Panel.Layout.flow('horizontal')),
    btnBacia, painelLegenda, info, painelGrafico, nota, creditos
  ]
});

// ---------------------------------------------------------------------
// 4b. Seção "Sobre os dados e a metodologia"
// ---------------------------------------------------------------------
function secao(t) { return ui.Label(t, {fontWeight: 'bold', fontSize: '14px', margin: '12px 8px 2px 8px'}); }
function par(t) { return ui.Label(t, {fontSize: '12px', whiteSpace: 'pre-wrap', margin: '2px 8px 4px 8px'}); }

var painelSobre = ui.Panel({widgets: [
  ui.Button({label: '← Voltar ao observatório', style: {margin: '8px'}, onClick: function () { mostrar(painelMonitor); }}),
  ui.Label('Sobre os dados e a metodologia', {fontSize: '18px', fontWeight: 'bold', margin: '4px 8px'}),

  secao('Objetivo'),
  par('O OBSERVA-BRS acompanha, mês a mês, a precipitação, a vegetação e o armazenamento de água ' +
      'terrestre na Bacia do Rio Senegal (cerca de 415 mil km², compartilhada por Guiné, Mali, Mauritânia ' +
      'e Senegal), região de transição entre o Sahel e o clima sudanês. Cada mês é comparado com a média ' +
      'do mesmo mês no período 2003–2024, para indicar se a situação está acima ou abaixo do normal.'),

  secao('1. Dados'),
  par('• Armazenamento de água terrestre (TWSa): NASA JPL GRACE/GRACE-FO Mascon RL06.3Mv04 com correção ' +
      'CRI (coleção NASA/GRACE/MASS_GRIDS_V04/MASCON_CRI). Anomalia de espessura equivalente de água (cm) ' +
      'em relação à média de 2004 a 2009, grade de 0,5° sobre mascons de cerca de 3° (≈ 300 km). ' +
      'GRACE: 2002–2017; GRACE-FO: desde 2018.'),
  par('• Vegetação (NDVI): MODIS Terra MOD13A3 v6.1, composição mensal com 1 km de resolução. ' +
      'Usam-se apenas pixels com qualidade boa ou marginal (SummaryQA ≤ 1); o valor é multiplicado por 0,0001.'),
  par('• Precipitação: CHIRPS 2.0 diário (0,05°, ≈ 5,5 km), que combina estimativas de satélite e estações ' +
      'pluviométricas. Os dias são somados por mês civil (mm/mês); só entram meses completos.'),

  secao('2. Processamento'),
  par('• Cada solução do GRACE/GRACE-FO é atribuída ao mês do ponto médio da sua janela de observação.'),
  par('• O valor de uma região é a média espacial dos pixels dentro do seu limite (escala de cálculo: ' +
      'CHIRPS ≈ 5,6 km; NDVI 5 km; TWSa ≈ 56 km).'),
  par('• Normal do mês = média do mesmo mês do calendário entre 2003 e 2024. ' +
      'Diferença = valor do mês escolhido − normal.'),
  par('• O gráfico mostra a série mensal desde 2003 com uma tendência linear por mínimos quadrados (linha ' +
      'vermelha). Ela é apenas indicativa: a análise estatística de tendência (Mann-Kendall e declividade de ' +
      'Sen) está na dissertação do autor.'),

  secao('3. Bacia e sub-bacias'),
  par('• Limite da bacia: arquivo vetorial do autor (asset Limite_Bacia).'),
  par('• Sub-bacias principais: unidades HydroBASINS nível 6 (Lehner e Grill, 2013) agrupadas pela ' +
      'topologia de drenagem, isto é, todas as unidades a montante de um exutório:'),
  par('   – Bafing: a montante de um ponto a jusante da barragem de Manantali;\n' +
      '   – Bakoye (com o Baoulé): a montante de Oualia;\n' +
      '   – Falémé: a montante de Kidira;\n' +
      '   – Alto Senegal (Bafoulabé–Bakel): o restante da área a montante de Bakel, com o Kolimbiné e o Karakoro;\n' +
      '   – Vale e Delta do Senegal: toda a área a jusante de Bakel.'),
  par('Os exutórios são aproximados e os limites são indicativos. As unidades HydroBASINS nível 6 também ' +
      'podem ser escolhidas clicando no mapa.'),

  secao('4. Cuidados na interpretação'),
  par('• O TWSa tem resolução efetiva de cerca de 300 km: em sub-bacias pequenas, o valor mistura o sinal de ' +
      'áreas vizinhas. Prefira a bacia inteira ou as sub-bacias grandes.'),
  par('• Há lacunas no GRACE/GRACE-FO (por exemplo, jul/2017–mai/2018 e meses isolados), e os dados chegam ' +
      'com 2 a 3 meses de atraso.'),
  par('• Na estação chuvosa, nuvens reduzem o número de pixels válidos de NDVI.'),
  par('• O CHIRPS é menos preciso onde há poucas estações pluviométricas.'),
  par('• Os resultados servem ao acompanhamento e à pesquisa; decisões operacionais devem considerar também ' +
      'dados de campo (estações, postos fluviométricos).'),

  secao('5. Referências'),
  par('Didan, K. (2021). MODIS/Terra Vegetation Indices Monthly L3 Global 1km SIN Grid V061. NASA EOSDIS LP DAAC.'),
  par('Funk, C. et al. (2015). The climate hazards infrared precipitation with stations – a new environmental ' +
      'record for monitoring extremes. Scientific Data, 2, 150066.'),
  par('Gorelick, N. et al. (2017). Google Earth Engine: Planetary-scale geospatial analysis for everyone. ' +
      'Remote Sensing of Environment, 202, 18–27.'),
  par('Lehner, B.; Grill, G. (2013). Global river hydrography and network routing: baseline data and new ' +
      'approaches to study the world\'s large river systems. Hydrological Processes, 27(15), 2171–2186.'),
  par('Watkins, M. M. et al. (2015). Improved methods for observing Earth\'s time variable mass distribution ' +
      'with GRACE using spherical cap mascons. J. Geophys. Res. Solid Earth, 120, 2648–2671.'),
  par('Wiese, D. N.; Landerer, F. W.; Watkins, M. M. (2016). Quantifying and reducing leakage errors in the ' +
      'JPL RL05M GRACE mascon solution. Water Resources Research, 52, 7490–7502.'),

  secao('6. Como citar'),
  par('DIOP, Serigne Abdou Ahad Mbacke. OBSERVA-BRS: Observatório da Água e da Vegetação da Bacia do Rio ' +
      'Senegal. Versão 0.2. Google Earth Engine App, 2026. DOI: 10.5281/zenodo.25109884.'),
  par('Desenvolvido no âmbito da dissertação "Monitoramento da (In)Evolução do Sahel na Bacia do Rio Senegal: ' +
      'Interações entre Armazenamento Hídrico e Dinâmica da Vegetação".'),
  ui.Label('DOI: 10.5281/zenodo.25109884',
    {fontSize: '12px', margin: '2px 8px 2px 8px'}, 'https://doi.org/10.5281/zenodo.25109884'),
  ui.Label('Código-fonte: github.com/lahadiop55-spec/observa-brs',
    {fontSize: '12px', margin: '2px 8px 12px 8px'}, 'https://github.com/lahadiop55-spec/observa-brs')
]});

var painel = ui.Panel({style: {width: '420px'}});
function mostrar(p) { painel.clear(); painel.add(p); }
mostrar(painelMonitor);

ui.root.clear();
ui.root.add(ui.SplitPanel(painel, mapa));

// ---------------------------------------------------------------------
// 5. Funções de atualização
// ---------------------------------------------------------------------
function legenda() {
  var v = VARS[estado.variavel];
  var lon = ee.Image.pixelLonLat().select('longitude');
  var grad = lon.multiply((v.vis.max - v.vis.min) / 100.0).add(v.vis.min);
  painelLegenda.clear();
  painelLegenda.add(ui.Label(estado.variavel + ' (' + v.unid + ')',
    {fontSize: '12px', margin: '4px 8px 0 8px'}));
  painelLegenda.add(ui.Thumbnail({
    image: grad.visualize(v.vis),
    params: {bbox: [0, 0, 100, 10], dimensions: '300x12'},
    style: {stretch: 'horizontal', margin: '2px 8px'}
  }));
  painelLegenda.add(ui.Panel([
    ui.Label(String(v.vis.min), {fontSize: '11px', margin: '0 8px'}),
    ui.Label(String(v.vis.max), {fontSize: '11px', margin: '0 8px', textAlign: 'right', stretch: 'horizontal'})
  ], ui.Panel.Layout.flow('horizontal')));
}

function contorno(fc, cor, largura) {
  return fc.style({color: cor, fillColor: '00000000', width: largura});
}

function atualizarMapa() {
  var v = VARS[estado.variavel];
  var d = ee.Date.fromYMD(estado.ano, estado.mes, 1);
  var col = v.col.filterDate(d, d.advance(1, 'month'));
  mapa.layers().reset();
  info.setValue('Carregando…');
  col.size().evaluate(function (n) {
    if (n > 0) {
      mapa.addLayer(ee.Image(col.first()).updateMask(MASCARA_BACIA), v.vis, estado.variavel);
    }
    mapa.addLayer(contorno(SUB, 'aaaaaa', 0.5), {}, 'Unidades HydroBASINS (nível 6)');
    mapa.addLayer(contorno(SUBP, '333333', 1.5), {}, 'Sub-bacias principais');
    mapa.addLayer(contorno(BACIA, '000000', 2), {}, 'Limite da bacia');
    if (estado.regiaoGeom) {
      mapa.addLayer(contorno(ee.FeatureCollection([ee.Feature(estado.regiaoGeom)]), 'ff0000', 3),
        {}, 'Seleção');
    }
    if (n === 0) {
      info.setValue('Sem dado de ' + estado.variavel + ' para ' + MESES[estado.mes - 1] + ' de ' +
        estado.ano + '. Pode ser uma lacuna do GRACE/GRACE-FO ou um mês ainda não publicado.');
    } else {
      atualizarSituacao();
    }
  });
}

function atualizarSituacao() {
  var v = VARS[estado.variavel];
  var d = ee.Date.fromYMD(estado.ano, estado.mes, 1);
  var geom = estado.regiaoGeom || GBACIA;
  var img = ee.Image(v.col.filterDate(d, d.advance(1, 'month')).first());
  var clim = v.col.filterDate('2003-01-01', '2025-01-01')
    .filter(ee.Filter.calendarRange(estado.mes, estado.mes, 'month')).mean();
  var media = function (i) {
    return i.reduceRegion({reducer: ee.Reducer.mean(), geometry: geom,
      scale: v.escala, bestEffort: true, maxPixels: 1e9}).get('valor');
  };
  ee.Dictionary({atual: media(img), normal: media(clim)}).evaluate(function (r, erro) {
    if (erro || !r || r.atual === null || r.normal === null) {
      info.setValue('Não foi possível calcular o valor para esta região e mês.');
      return;
    }
    var dif = r.atual - r.normal;
    var sit = Math.abs(dif) < 1e-9 ? 'igual ao normal' : (dif > 0 ? 'acima do normal' : 'abaixo do normal');
    var extra = '';
    var s = infoSub[estado.regiaoNome];
    if (s) { extra = s.descricao + ' – ' + Math.round(s.area).toLocaleString('pt-BR') + ' km²\n'; }
    info.setValue(
      estado.regiaoNome + '\n' + extra + MESES[estado.mes - 1] + ' de ' + estado.ano + ': ' +
      fmt(r.atual, v.casas) + ' ' + v.unid + '\n' +
      'Média de ' + MESES[estado.mes - 1] + ' (2003–2024): ' + fmt(r.normal, v.casas) + ' ' + v.unid + '\n' +
      'Diferença: ' + (dif >= 0 ? '+' : '') + fmt(dif, v.casas) + ' ' + v.unid + ' (' + sit + ')');
  });
}

function atualizarGrafico() {
  var v = VARS[estado.variavel];
  // geometria simplificada (evita erro de projeção do MODIS no gráfico)
  var geom = ee.Geometry(estado.regiaoGeom || GBACIA).simplify(ee.ErrorMargin(1000));
  painelGrafico.clear();
  painelGrafico.add(ui.Label('Carregando a série…', {fontSize: '12px', margin: '8px'}));
  // série calculada mês a mês com reduceRegion (evita o erro de projeção do MODIS)
  var serie = v.col.map(function (img) {
    var val = img.reduceRegion({reducer: ee.Reducer.mean(), geometry: geom,
      scale: v.escala, bestEffort: true, maxPixels: 1e9}).get('valor');
    return ee.Feature(null, {'system:time_start': img.get('system:time_start'), valor: val});
  }).filter(ee.Filter.notNull(['valor']));
  var grafico = ui.Chart.feature.byFeature(serie, 'system:time_start', 'valor')
    .setChartType('LineChart')
    .setOptions({
      title: estado.variavel + ' – ' + estado.regiaoNome,
      vAxis: {title: v.unid}, hAxis: {title: 'Ano', format: 'yyyy'},
      legend: {position: 'none'}, lineWidth: 1, pointSize: 0,
      series: {0: {color: '2166ac'}},
      trendlines: {0: {type: 'linear', color: 'red', lineWidth: 2, opacity: 0.6}}
    });
  painelGrafico.clear();
  painelGrafico.add(grafico);
}

function atualizarTudo() {
  legenda();
  atualizarMapa();
  atualizarGrafico();
}

// Clique no mapa: escolhe a sub-bacia que contém o ponto
mapa.onClick(function (c) {
  var p = ee.Geometry.Point([c.lon, c.lat]);
  if (estado.detalhe === 'Sub-bacia principal') {
    var fp = SUBP.filterBounds(p);
    fp.aggregate_array('nome').evaluate(function (nomes) {
      if (!nomes || nomes.length === 0) {
        info.setValue('O ponto clicado está fora da Bacia do Rio Senegal.');
        return;
      }
      selRegiao.setValue(nomes[0], false);
      escolherRegiao(nomes[0]);
    });
    return;
  }
  var achadas = SUB.filterBounds(p);
  achadas.size().evaluate(function (n) {
    if (n === 0) {
      info.setValue('O ponto clicado está fora das sub-bacias da BRS.');
      return;
    }
    var f = ee.Feature(achadas.first());
    f.get('HYBAS_ID').evaluate(function (id) {
      estado.regiaoGeom = f.geometry();
      estado.regiaoNome = 'Unidade HydroBASINS ' + id;
      selRegiao.setValue(null, false);
      atualizarTudo();
    });
  });
});

atualizarTudo();
