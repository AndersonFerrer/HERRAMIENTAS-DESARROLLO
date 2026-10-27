-- =====================================================================
-- Algo Plataforma — Migración 0001
-- Perfil de usuario: sexo y fecha de nacimiento (mínimo 17 años)
-- Ejecutar: pnpm --filter api db:migrate
-- =====================================================================

ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS sexo            varchar(10),
    ADD COLUMN IF NOT EXISTS fecha_nacimiento date;

ALTER TABLE usuarios
    DROP CONSTRAINT IF EXISTS ck_usuarios_sexo;

ALTER TABLE usuarios
    ADD CONSTRAINT ck_usuarios_sexo
        CHECK (sexo IS NULL OR sexo IN ('masculino', 'femenino', 'otro'));

COMMENT ON COLUMN usuarios.sexo IS
    'Sexo declarado: masculino, femenino u otro. NULL en cuentas anteriores a la migración 0001.';
COMMENT ON COLUMN usuarios.fecha_nacimiento IS
    'Fecha de nacimiento. La cuenta requiere al menos 17 años cumplidos.';

-- Regla semántica: no puede ser un CHECK porque CURRENT_DATE no es IMMUTABLE.
CREATE OR REPLACE FUNCTION fn_validar_edad_usuario() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.fecha_nacimiento IS NOT NULL
       AND NEW.fecha_nacimiento > (CURRENT_DATE - INTERVAL '17 years') THEN
        RAISE EXCEPTION 'El usuario debe tener al menos 17 años (fecha %)', NEW.fecha_nacimiento
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_usuarios_edad ON usuarios;

CREATE TRIGGER trg_usuarios_edad
BEFORE INSERT OR UPDATE OF fecha_nacimiento ON usuarios
FOR EACH ROW EXECUTE FUNCTION fn_validar_edad_usuario();
