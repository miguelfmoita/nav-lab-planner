# Nav Lab Planner · v0.1.1

Uma Vida a Caminhar · GPX Explorer

[Open Planner](https://miguelfmoita.github.io/nav-lab-planner/)

Importa GPX locais com **Importar GPX**. Os ficheiros ficam na memória durante a sessão. Os fornecedores de mapas recebem pedidos das zonas visualizadas. Os mapas requerem Internet.

- **Stages** permite isolar tracks ou, num track único, segmentos. All stages repõe o percurso completo. A demonstração divide um percurso de Chevreuse em duas partes.
- **Segment Analysis** permite ajustar o intervalo em km. Fecha a secção para remover a seleção.
- **Waypoints** permite pesquisar nomes e descrições. Cada etapa inclui os pontos mais próximos dessa etapa e os que ficam a até 25 m dela. Pode haver pontos partilhados.
- D+ e D− usam as altitudes originais sem suavização. Sem altimetria completa ficam indisponíveis.

Para testar localmente, executa `python3 -m http.server 8080` nesta pasta e abre http://localhost:8080/. Para publicar no GitHub Pages seleciona main e / (root).

Baseado no Navigation Lab v0.4.6. Leaflet 1.9.4 incluído sob licença BSD, ver LICENSE-Leaflet.txt.

Em Etapas, A e B indicam partida e chegada. E2 assinala o início da segunda etapa e assim sucessivamente. F1 identifica o fim da primeira etapa quando a seguinte começa a mais de 25 m. A/B indica um circuito.
