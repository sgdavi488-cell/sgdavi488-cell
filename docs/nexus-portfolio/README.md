# NEXUS PORTFOLIO

Simulador educacional de carteira americana hospedado no GitHub Pages.

- Saldo inicial fictício: US$ 1.000
- Compra e venda simuladas de ações e ETFs
- Preço médio, valor da carteira e lucro/prejuízo não realizado
- Histórico de operações salvo no navegador
- Cotações via WebSocket Twelve Data quando a chave e o plano permitem os símbolos selecionados

## Acesso
Depois de habilitar GitHub Pages usando a fonte GitHub Actions, o site estará em:
https://sgdavi488-cell.github.io/nexus-portfolio/

## Cotações
Clique em Conectar cotações e informe uma chave de API Twelve Data. A chave é mantida apenas em sessionStorage neste navegador e não é incluída no repositório. O navegador conecta diretamente ao endpoint de preços WebSocket da Twelve Data.

A disponibilidade de cotações em tempo real e de símbolos de mercado dos EUA depende do plano, das permissões e dos créditos do provedor. Se o provedor não autorizar o plano ou o símbolo, o app não inventará preços.

SEGURANÇA: não compartilhe sua chave e não cole sua chave em arquivos do projeto, HTML, JavaScript ou GitHub. Peça a um responsável para ajudar a obter e usar uma chave conforme os termos do provedor. A chave digitada no navegador fica acessível à sessão local do próprio navegador.

## Publicação
O workflow .github/workflows/pages.yml publica automaticamente a pasta docs em cada push para main. Nas configurações do repositório, abra Settings → Pages e selecione GitHub Actions em Build and deployment → Source.

## Limitações
- Não é corretora e não envia ordens reais.
- O resultado da carteira usa as cotações recebidas; mercado fechado significa que a última cotação pode não mudar.
- A valorização exibida no card compara o preço atual com a primeira cotação recebida nesta sessão, não com o fechamento oficial do dia.
- O gráfico guarda pontos após operações simuladas; não é um histórico oficial de mercado.
- O saldo, as posições e as operações ficam no localStorage deste navegador. Para começar do zero, use Reiniciar carteira.
