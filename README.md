# Luís Black | Gestão Vocal

Sistema integrado de avaliação e gestão vocal do Instituto da Voz Luís Black, baseado no
**PIAV-LB (Protocolo Integrado de Avaliação Vocal Luís Black)**. O PIAV-LB é uma metodologia
clínica institucional e não é apresentado como instrumento psicométrico validado de forma independente.

## Executar

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # testes de pontuação, música, estatística, relatórios, pesquisa e permissões
npm run test:sql     # valida o esquema SQL e as políticas RLS em PostgreSQL local (PGlite)
npm run build        # gera dist/ (site estático)
```

Sem configuração, a aplicação abre em **modo demonstrativo**: dados fictícios em IndexedDB do
navegador, login por perfil (Administrador, Fonoaudiólogo, Secretaria, Pesquisador). Não use dados reais neste modo.

## Modo servidor (Supabase)

1. Crie um projeto Supabase (região São Paulo recomendada).
2. Execute `supabase/migrations/0001_init.sql` no SQL Editor.
3. Crie a organização: `insert into organizations(name) values ('Instituto da Voz Luís Black') returning id;`
4. Desative o cadastro público (Authentication > Providers > Email > desmarcar "Allow new users to sign up").
5. Crie os usuários em Authentication > Users e vincule cada um:
   `insert into professionals(id, organization_id, auth_user_id, role, data) values ('<id>', '<org>', '<auth uid>', 'admin', '{"name":"...","email":"...","active":true}');`
6. Copie `.env.example` para `.env` com URL, chave anon e ID da organização. Gere o build e publique `dist/` em hospedagem estática com HTTPS (com fallback de rotas para `index.html`).

## Estrutura de armazenamento

- Tabelas com colunas de controle (`id`, `organization_id`, `patient_id`, `version`, datas, autor) e registro completo em `data jsonb`.
- Tabelas: `organizations`, `professionals`, `patients`, `patient_classifications`, `patient_consents`, `assessments`,
  `audio_recordings`, `medical_exams`, `attachments`, `treatment_plans`, `clinical_sessions`, `appointments`, `reports`,
  `research_groups`, `audit_logs`, `protocols`, `settings`.
- Derivadas por gatilho a partir das avaliações concluídas: `protocol_scores`, `acoustic_measurements`, `aerodynamic_measurements`, `vocal_ranges`.
- Arquivos (áudios, exames, documentos) no bucket privado `clinical-files`, caminho `<organização>/<chave>`, acesso por URL assinada de 60 s.

## Segurança implementada

- RLS por organização e perfil em todas as tabelas; secretaria e administrador não leem dados clínicos.
- Avaliação concluída não pode ser sobrescrita nem excluída (gatilho); alteração somente por retificação com justificativa.
- Relatório emitido é imutável; nova versão preserva o anterior.
- Auditoria somente de inclusão, sempre em nome do próprio usuário.
- Papel do usuário não pode ser alterado por ele mesmo.
- Sessão expira por inatividade; nenhuma chave secreta no frontend; nenhum dado clínico enviado a serviços externos.

## Limitações conhecidas

- O módulo de pesquisa calcula o conjunto pseudonimizado no navegador a partir dos dados que o perfil enxerga.
  No modo servidor o perfil Pesquisador não lê dados clínicos; falta uma função SQL que entregue o conjunto pseudonimizado.
- Portal do paciente e envio de questionários por link ainda não implementados.
- Análise de sinal (espectrograma, F0, dBFS) é apenas visual e experimental; medidas acústicas oficiais devem vir de software especializado (ex.: Praat).
- Exportação Word em formato .doc compatível (HTML). PDF via impressão do navegador.
- Referências dos protocolos marcadas como "a conferir" até verificação na fonte primária.
