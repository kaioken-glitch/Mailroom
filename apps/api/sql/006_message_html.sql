-- Preserve sanitized inbound email markup so the UI can render CTA links and branding.
alter table public.messages add column if not exists body_html text;
