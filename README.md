# OBSERVA-BRS – Observatório da Água e da Vegetação da Bacia do Rio Senegal

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25109884.svg)](https://doi.org/10.5281/zenodo.25109884)

Aplicativo do Google Earth Engine para acompanhar, mês a mês, a **precipitação** (CHIRPS), a **vegetação** (NDVI MODIS) e o **armazenamento de água terrestre** (TWSa GRACE/GRACE-FO) na Bacia do Rio Senegal (≈ 415 mil km²; Guiné, Mali, Mauritânia e Senegal), de 2003 até o último mês disponível.

**Acesse o app:** https://project-4802bd60-1920-4325-9f8.projects.earthengine.app/view/observa-brs

*English summary:* OBSERVA-BRS is a Google Earth Engine app to monitor monthly rainfall (CHIRPS), vegetation (MODIS NDVI) and terrestrial water storage anomalies (GRACE/GRACE-FO) in the Senegal River Basin, for the whole basin and its five main sub-basins, from 2003 onwards.

## O que o app faz

- Mapa mensal de cada variável, recortado na bacia.
- Valor médio da região escolhida no mês, comparado com a média do mesmo mês em 2003–2024 (acima ou abaixo do normal).
- Série temporal mensal desde 2003, com tendência linear indicativa.
- Escolha da região: bacia inteira, cinco sub-bacias principais (Bafing, Bakoye, Falémé, Alto Senegal e Vale e Delta) ou unidades HydroBASINS nível 6, pela lista ou clicando no mapa.
- Página "Sobre os dados e a metodologia", com fontes, processamento, limitações e referências.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `observa_brs_v02.js` | Código do app (Code Editor do GEE) |
| `subbacias_brs.js` | Delimitação das sub-bacias principais a partir do HydroBASINS nível 6 e exportação do asset `BRS_Subbacias` |
| `CITATION.cff` | Como citar |
| `LICENSE` | Licença GPL-3.0 |

## Dados

| Variável | Produto | Resolução | Processamento |
|---|---|---|---|
| TWSa | NASA JPL GRACE/GRACE-FO Mascon RL06.3Mv04, CRI | 0,5° (mascons ≈ 3°) | Mês atribuído pelo ponto médio da janela de observação; anomalia em relação a 2004–2009 (cm) |
| NDVI | MODIS Terra MOD13A3 v6.1 | 1 km, mensal | Pixels com SummaryQA ≤ 1; fator 0,0001 |
| Precipitação | CHIRPS 2.0 diário | 0,05° | Soma por mês civil (mm/mês), só meses completos |

## Sub-bacias

As unidades HydroBASINS nível 6 (Lehner e Grill, 2013) são agrupadas pela topologia de drenagem (`NEXT_DOWN`): cada sub-bacia reúne todas as unidades a montante de um exutório aproximado (Bafing a jusante de Manantali; Bakoye em Oualia; Falémé em Kidira; Rio Senegal em Bakel). O Alto Senegal é o restante da área a montante de Bakel, e o Vale e Delta é toda a área a jusante. Os limites são indicativos.

## Como reproduzir

1. Envie o limite da bacia como asset do GEE e ajuste `ASSET_BACIA` nos dois scripts.
2. Rode `subbacias_brs.js` e exporte o asset `BRS_Subbacias` (aba Tasks); ajuste o caminho do asset no app.
3. Abra `observa_brs_v02.js` no Code Editor e clique em Run. Para publicar, use Apps → New App e dê ao app acesso de leitura aos assets.

## Limitações

- O TWSa tem resolução efetiva de cerca de 300 km; em regiões pequenas, mistura o sinal de áreas vizinhas.
- O GRACE/GRACE-FO tem lacunas (ex.: jul/2017–mai/2018) e chega com 2 a 3 meses de atraso.
- Nuvens na estação chuvosa reduzem os pixels válidos de NDVI; o CHIRPS é menos preciso onde há poucas estações.

## Como citar

DIOP, Serigne Abdou Ahad Mbacke. **OBSERVA-BRS: Observatório da Água e da Vegetação da Bacia do Rio Senegal**. Versão 0.2. Google Earth Engine App, 2026. DOI: https://doi.org/10.5281/zenodo.25109884. Disponível em: https://github.com/lahadiop55-spec/observa-brs.

O DOI acima vale para todas as versões e aponta sempre para a mais recente; cada versão tem também seu DOI próprio no Zenodo (v0.2: 10.5281/zenodo.25109885).

Desenvolvido no âmbito da dissertação "Monitoramento da (In)Evolução do Sahel na Bacia do Rio Senegal: Interações entre Armazenamento Hídrico e Dinâmica da Vegetação".

## Referências

- Didan, K. (2021). MODIS/Terra Vegetation Indices Monthly L3 Global 1km SIN Grid V061. NASA EOSDIS LP DAAC.
- Funk, C. et al. (2015). The climate hazards infrared precipitation with stations – a new environmental record for monitoring extremes. *Scientific Data*, 2, 150066.
- Gorelick, N. et al. (2017). Google Earth Engine: Planetary-scale geospatial analysis for everyone. *Remote Sensing of Environment*, 202, 18–27.
- Lehner, B.; Grill, G. (2013). Global river hydrography and network routing: baseline data and new approaches to study the world's large river systems. *Hydrological Processes*, 27(15), 2171–2186.
- Watkins, M. M. et al. (2015). Improved methods for observing Earth's time variable mass distribution with GRACE using spherical cap mascons. *J. Geophys. Res. Solid Earth*, 120, 2648–2671.
- Wiese, D. N.; Landerer, F. W.; Watkins, M. M. (2016). Quantifying and reducing leakage errors in the JPL RL05M GRACE mascon solution. *Water Resources Research*, 52, 7490–7502.

## Licença

GPL-3.0 © 2026 Serigne Abdou Ahad Mbacke Diop. Os dados usados pertencem aos seus provedores (NASA/JPL, NASA LP DAAC, UCSB-CHG, WWF/HydroSHEDS) e seguem as licenças deles.
