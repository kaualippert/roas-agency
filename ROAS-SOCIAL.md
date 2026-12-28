# ROAS Social — ativação

1. Configure APP_ORIGIN com o domínio HTTPS público de produção, sem proteção de acesso à rota de mídia. Defina CRON_SECRET como segredo aleatório de pelo menos 32 bytes no servidor. Nunca use prefixo VITE_ para segredos.
2. Na Meta, valide o acesso do aplicativo às permissões pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic e instagram_content_publish. Em Marketing → ROAS Social, um administrador deve autorizar a publicação na Meta. Vincule o Instagram profissional à Página correta.
3. Configure um agendador externo para GET /api/social/run a cada minuto no domínio de produção, com Authorization: Bearer <CRON_SECRET>. Não coloque o segredo na URL. Se o plano da Vercel aceitar frequência de um minuto, pode usar Vercel Cron em vez do agendador externo: adicionar ao objeto raiz de vercel.json antes de publicar:

    "crons": [{"path": "/api/social/run", "schedule": "* * * * *"}]

4. Verifique o agendador sem posts pendentes: resposta 200 com processed false. Teste primeiro com um perfil de teste autorizado. Cada chamada reserva um post aprovado. Se houver vários no mesmo horário, podem sair em minutos diferentes. Após uma hora de atraso o envio expira.
5. Crie um post por rede, confira o perfil e compartilhe o link privado apenas com o aprovador. O link é uma credencial de uso único, não comprova identidade. Não fica disponível para nova cópia após sair. Em caso de perda, cancele e recrie. Um pedido de ajuste exige uma nova publicação e nova aprovação. Confirme no perfil antes de reenviar se o status indicar dúvida.

Sem agendador, não há envio automático. O portal não é uma área de login. A mídia fica em social_posts no MongoDB; a URL temporária usada pela Meta só funciona por dez minutos. Não use material sensível. Defina política de retenção antes de operar em escala.
