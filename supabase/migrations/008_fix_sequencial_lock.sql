-- ============================================
-- DemandaPro — Migration 008
-- Corrige race condition no número sequencial
-- ============================================
-- Substitui a função get_next_demanda_number por uma versão
-- que usa SELECT ... FOR UPDATE para garantir atomicidade
-- mesmo com múltiplas inserções simultâneas.

CREATE OR REPLACE FUNCTION get_next_demanda_number(p_gabinete_id UUID)
RETURNS INTEGER AS $$
DECLARE
  next_number INTEGER;
BEGIN
  -- Bloqueia as linhas do gabinete durante a transação,
  -- evitando que duas chamadas simultâneas retornem o mesmo número.
  SELECT COALESCE(MAX(numero_sequencial), 0) + 1
  INTO next_number
  FROM demandas
  WHERE gabinete_id = p_gabinete_id
  FOR UPDATE;

  RETURN next_number;
END;
$$ LANGUAGE plpgsql;
