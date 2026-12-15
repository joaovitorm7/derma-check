-- Execute no SQL Editor do projeto Supabase.
-- vinculo_id, remetente_id e lesao_id referenciam o MySQL, por isso não há FOREIGN KEY aqui:
-- o backend valida o vínculo antes de ler ou gravar.
CREATE TABLE IF NOT EXISTS mensagens (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  vinculo_id INT NOT NULL,
  remetente_id INT NOT NULL,
  lesao_id INT NULL,
  lesao_nome TEXT NULL,
  conteudo TEXT NOT NULL CHECK (length(conteudo) > 0),
  lida BOOLEAN NOT NULL DEFAULT FALSE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mensagens_vinculo ON mensagens (vinculo_id, criado_em);

-- RLS ligado e sem políticas: só a service_role (backend) acessa a tabela.
ALTER TABLE mensagens ENABLE ROW LEVEL SECURITY;

-- Tabelas criadas pelo SQL Editor não ganham permissão automática para as roles da API.
GRANT SELECT, INSERT, UPDATE ON public.mensagens TO service_role;
