-- Deploy through Supabase SQL Editor as the project owner. Not executed by the app.
-- Intentionally CREATE, not CREATE OR REPLACE: fail rather than overwrite an
-- unexpected existing function. No table changes, table grants or RLS changes.
BEGIN;

CREATE FUNCTION public.cancel_friend_request(p_request_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_deleted_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Debes iniciar sesión' USING ERRCODE = '42501';
  END IF;

  -- DELETE is atomic and locks the matching row. If acceptance wins a race,
  -- its status is no longer pending and this statement cannot delete it.
  DELETE FROM public.friend_requests
  WHERE id = p_request_id
    AND sender_id = v_user_id
    AND status = 'pending'
  RETURNING id INTO v_deleted_id;

  IF v_deleted_id IS NULL THEN
    -- Same result for missing, foreign, received or already-resolved requests.
    RAISE EXCEPTION 'La solicitud enviada ya no está pendiente o no está disponible'
      USING ERRCODE = 'P0001';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.cancel_friend_request(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_friend_request(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.cancel_friend_request(uuid) TO authenticated;

COMMIT;
