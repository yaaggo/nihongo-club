-- ==============================================================================
-- NIHONGO CLUB — Pre-seed de traçados de escrita para o usuário admin de teste
-- ==============================================================================

INSERT INTO writing_drawings (user_id, module_id, character_id, phase, svg, stroke_count)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-a', 'trace', '<svg><path d="M10 10 L20 20"/></svg>', 5),
  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-a', 'copy', '<svg><path d="M10 10 L20 20"/></svg>', 5),
  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-a', 'memory', '<svg><path d="M10 10 L20 20"/></svg>', 5),

  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-i', 'trace', '<svg><path d="M10 10 L20 20"/></svg>', 5),
  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-i', 'copy', '<svg><path d="M10 10 L20 20"/></svg>', 5),
  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-i', 'memory', '<svg><path d="M10 10 L20 20"/></svg>', 5),

  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-u', 'trace', '<svg><path d="M10 10 L20 20"/></svg>', 5),
  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-u', 'copy', '<svg><path d="M10 10 L20 20"/></svg>', 5),
  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-u', 'memory', '<svg><path d="M10 10 L20 20"/></svg>', 5),

  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-e', 'trace', '<svg><path d="M10 10 L20 20"/></svg>', 5),
  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-e', 'copy', '<svg><path d="M10 10 L20 20"/></svg>', 5),
  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-e', 'memory', '<svg><path d="M10 10 L20 20"/></svg>', 5),

  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-o', 'trace', '<svg><path d="M10 10 L20 20"/></svg>', 5),
  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-o', 'copy', '<svg><path d="M10 10 L20 20"/></svg>', 5),
  ('00000000-0000-0000-0000-000000000001', 'hiragana-vogais', 'hiragana-o', 'memory', '<svg><path d="M10 10 L20 20"/></svg>', 5)
ON CONFLICT (user_id, module_id, character_id, phase) DO NOTHING;
