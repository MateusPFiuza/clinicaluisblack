-- O perfil administrador passa a cadastrar e editar pacientes e consentimentos (dados administrativos),
-- como a secretaria. Avaliações, gravações, exames, relatórios e demais dados clínicos continuam sem acesso.
select apply_policy('patients',         array['fono','admin','secretaria'], array['fono','admin','secretaria'], array['fono','admin','secretaria'], array['fono']);
select apply_policy('patient_consents', array['fono','admin','secretaria'], array['fono','admin','secretaria'], array['fono','admin','secretaria'], array[]::text[]);
