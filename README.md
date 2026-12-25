# Nav Lab Planner · v0.4.3

Uma Vida a Caminhar · GPX Explorer

[Open Planner](https://miguelfmoita.github.io/nav-lab-planner/)

Importa GPX locais com **Importar GPX**. Os ficheiros ficam na memória durante a sessão até escolheres Guardar. Os fornecedores de mapas recebem pedidos das zonas visualizadas. Os mapas requerem Internet.

- **Stages** permite isolar tracks ou, num track único, segmentos. Cada etapa mantém a mesma cor no mapa, no perfil e na lista. All stages repõe o percurso completo. A demonstração divide um percurso de Chevreuse em duas partes.
- **Segment Analysis** permite ajustar o intervalo em km. Fecha a secção para remover a seleção.
- **Waypoints** permite pesquisar nomes e descrições. Cada etapa inclui os pontos mais próximos dessa etapa e os que ficam a até 25 m dela. Pode haver pontos partilhados.
- D+ e D− usam a altimetria selecionada. Raw preserva os valores originais. Sem altimetria completa ficam indisponíveis.

Para testar localmente, executa `python3 -m http.server 8080` nesta pasta e abre http://localhost:8080/. Para publicar no GitHub Pages seleciona main e / (root).

Baseado no Navigation Lab v0.4.6. Leaflet 1.9.4 incluído sob licença BSD, ver LICENSE-Leaflet.txt.

Em Etapas, A e B indicam partida e chegada. E2 assinala o início da segunda etapa e assim sucessivamente. F1 identifica o fim da primeira etapa quando a seguinte começa a mais de 25 m. A/B indica um circuito.

## Segment Analysis

From e To usam a posição projetada de cada waypoint no percurso atual. Em passagens repetidas verifica o km ou ajusta manualmente. Ao cruzar um limite, o outro volta ao extremo do percurso. All recupera a vista completa da seleção ativa.

Cada par de pontos com distância positiva é classificado pelo declive horizontal. Plano inclui −2% a +2%. As médias de subida e descida são ponderadas pela distância de cada classe. D+ e D− incluem também as pequenas variações no plano. O ruído da altimetria pode afetar os valores.

Subidas procura um mínimo local e o máximo seguinte até uma perda de 30 m ou ao fim dos dados contínuos. Exige 500 m de extensão, 100 m de ganho líquido e 4% de inclinação média. A lista abrange toda a etapa ou percurso ativo. Δh representa a diferença de cotas. A deteção é experimental.

## Descidas e suavização

Descidas aplica os mesmos critérios em sentido inverso. A perda líquida mínima é de 100 m em pelo menos 500 m, com declive médio de −4% ou mais acentuado. Uma recuperação de 30 m desde o mínimo fecha uma descida.

A janela de 10, 25, 50 ou 100 m corresponde à largura total da média móvel centrada, ponderada pela distância horizontal sobre o perfil interpolado linearmente. A janela encurta simetricamente nas extremidades, preservando as cotas inicial e final. Não atravessa segmentos, falhas de altitude ou pontos consecutivos de distância nula. A alteração recalcula perfil, estatísticas e deteção de subidas e descidas mantendo o intervalo quilométrico. Os waypoints conservam as referências originais. A suavização pode reduzir tanto o ruído como as ondulações reais.

## Biblioteca local

Guardar mantém o GPX completo, mesmo com uma etapa isolada ou suavização ativa. A biblioteca IndexedDB é local ao navegador ou app instalada. O GPX não é enviado para o repositório. Guardar cópia cria uma entrada separada. Atualizar substitui um percurso por outro GPX após validação e confirmação, conservando o nome da entrada. Exportar recupera o GPX sem suavização. Eliminar remove só a cópia local. Mantém os originais na Drive porque o armazenamento local pode ser limpo. Não existe sincronização entre dispositivos.

## Layers

Abre o percurso principal como habitualmente. Em Layers podes sobrepor GPX da biblioteca, da sessão ou de vários ficheiros locais. As referências mostram os traçados completos com padrões e cores diferentes. O contador indica quantos percursos estão visíveis, incluindo o principal. Enquadrar visíveis ajusta o mapa ao conjunto.

Tornar principal troca o percurso analisado pela referência escolhida. O principal anterior passa a referência completa. Perfil, etapas, estatísticas e waypoints seguem só o principal. Retirar uma referência não apaga o GPX da biblioteca. O conjunto de camadas é temporário e desaparece ao recarregar a app.

## Perfis das camadas

Cada traçado começa no seu km 0. O gráfico partilha as escalas em km e metros, até ao fim do percurso visível mais longo, e aplica a mesma suavização a todos. Os mesmos quilómetros não implicam a mesma localização. Só o principal controla a leitura, a seleção e a análise. A opção Etapas mostra também os limites das referências no mapa e no gráfico. Um círculo marca o início, um losango a transição e um quadrado o fim. Os troços sem altitude ficam em branco.

## Descrição

A secção entre Stages e Waypoints mostra a descrição geral dos metadados GPX ou, na sua ausência, do único track ou rota. Cada etapa usa a descrição do respetivo track, rota ou segmento. Na ausência de desc, é usado cmt do mesmo elemento. Se faltar texto, a secção avisa. As descrições dos waypoints continuam separadas.
