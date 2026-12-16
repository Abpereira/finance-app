CREATE TABLE public.household_finance_data (
  household_id uuid PRIMARY KEY REFERENCES public.households (id) ON DELETE CASCADE,
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.household_finance_data ENABLE ROW LEVEL SECURITY;

CREATE POLICY household_finance_data_select_member
  ON public.household_finance_data FOR SELECT TO authenticated
  USING (public.is_household_member(household_id));
CREATE POLICY household_finance_data_insert_member
  ON public.household_finance_data FOR INSERT TO authenticated
  WITH CHECK (public.is_household_member(household_id));
CREATE POLICY household_finance_data_update_member
  ON public.household_finance_data FOR UPDATE TO authenticated
  USING (public.is_household_member(household_id))
  WITH CHECK (public.is_household_member(household_id));
CREATE POLICY household_finance_data_delete_member
  ON public.household_finance_data FOR DELETE TO authenticated
  USING (public.is_household_member(household_id));

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.household_finance_data TO authenticated;
