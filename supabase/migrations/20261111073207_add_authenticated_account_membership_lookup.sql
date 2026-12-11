CREATE OR REPLACE FUNCTION public.my_business_accounts()
RETURNS TABLE(account_id uuid, display_name text, membership_role text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $$
 SELECT a.id,a.display_name,m.role
 FROM public.business_account_memberships AS m
 JOIN public.business_accounts AS a ON a.id=m.account_id
 WHERE m.user_id=(SELECT auth.uid())
$$;
REVOKE ALL ON FUNCTION public.my_business_accounts() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_business_accounts() TO authenticated;
