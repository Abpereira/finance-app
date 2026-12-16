CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL UNIQUE REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT 'Financeiro familiar',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.household_members (
  household_id uuid NOT NULL REFERENCES public.households (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, user_id)
);

CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households (id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('income', 'expense', 'investment', 'transfer')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (household_id, id),
  UNIQUE (household_id, name, type)
);

CREATE TABLE public.cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households (id) ON DELETE CASCADE,
  name text NOT NULL,
  credit_limit numeric(14, 2) NOT NULL DEFAULT 0 CHECK (credit_limit >= 0),
  closing_day smallint NOT NULL CHECK (closing_day BETWEEN 1 AND 31),
  due_day smallint NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (household_id, id)
);

CREATE TABLE public.fixed_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households (id) ON DELETE CASCADE,
  description text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  category_id uuid,
  due_day smallint NOT NULL CHECK (due_day BETWEEN 1 AND 31),
  payment_method text CHECK (payment_method IN ('cash', 'pix', 'debit', 'credit_card')),
  card_id uuid,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (household_id, id),
  FOREIGN KEY (household_id, category_id)
    REFERENCES public.categories (household_id, id),
  FOREIGN KEY (household_id, card_id)
    REFERENCES public.cards (household_id, id)
);

CREATE TABLE public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households (id) ON DELETE CASCADE,
  transaction_date date NOT NULL,
  description text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  type text NOT NULL CHECK (type IN ('income', 'expense', 'investment', 'transfer')),
  category_id uuid,
  subcategory text,
  payment_method text CHECK (payment_method IN ('cash', 'pix', 'debit', 'credit_card')),
  card_id uuid,
  installments smallint,
  current_installment smallint,
  status text DEFAULT 'pending' CHECK (status IS NULL OR status IN ('paid', 'pending')),
  notes text,
  fixed_expense_id uuid,
  competence_month date,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (installments IS NULL AND current_installment IS NULL)
    OR (
      installments IS NOT NULL
      AND current_installment IS NOT NULL
      AND installments > 0
      AND current_installment BETWEEN 1 AND installments
    )
  ),
  CHECK (
    (fixed_expense_id IS NULL AND competence_month IS NULL)
    OR (fixed_expense_id IS NOT NULL AND competence_month IS NOT NULL)
  ),
  CHECK (
    competence_month IS NULL
    OR competence_month = date_trunc('month', competence_month)::date
  ),
  FOREIGN KEY (household_id, category_id)
    REFERENCES public.categories (household_id, id),
  FOREIGN KEY (household_id, card_id)
    REFERENCES public.cards (household_id, id),
  FOREIGN KEY (household_id, fixed_expense_id)
    REFERENCES public.fixed_expenses (household_id, id),
  UNIQUE (household_id, fixed_expense_id, competence_month)
);

CREATE TABLE public.assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households (id) ON DELETE CASCADE,
  institution text,
  name text NOT NULL,
  asset_type text NOT NULL CHECK (
    asset_type IN ('reserve', 'fixed_income', 'cash', 'property', 'vehicle', 'other', 'debt')
  ),
  invested_amount numeric(14, 2) CHECK (invested_amount IS NULL OR invested_amount >= 0),
  current_amount numeric(14, 2) NOT NULL CHECK (current_amount >= 0),
  applied_on date,
  profitability numeric(8, 4),
  notes text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (household_id, id)
);

CREATE TABLE public.asset_valuations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households (id) ON DELETE CASCADE,
  asset_id uuid NOT NULL,
  valuation_date date NOT NULL DEFAULT current_date,
  current_amount numeric(14, 2) NOT NULL CHECK (current_amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (household_id, asset_id)
    REFERENCES public.assets (household_id, id) ON DELETE CASCADE,
  UNIQUE (household_id, asset_id, valuation_date)
);

CREATE TABLE public.goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households (id) ON DELETE CASCADE,
  name text NOT NULL,
  goal_type text NOT NULL CHECK (goal_type IN ('savings', 'property', 'income')),
  target_amount numeric(14, 2) CHECK (target_amount IS NULL OR target_amount >= 0),
  current_amount numeric(14, 2) CHECK (current_amount IS NULL OR current_amount >= 0),
  target_monthly_income numeric(14, 2) CHECK (
    target_monthly_income IS NULL OR target_monthly_income >= 0
  ),
  withdrawal_rate numeric(8, 4) CHECK (
    withdrawal_rate IS NULL OR withdrawal_rate BETWEEN 0 AND 100
  ),
  deadline date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (household_id, id)
);

CREATE TABLE public.goal_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households (id) ON DELETE CASCADE,
  goal_id uuid NOT NULL,
  movement_type text NOT NULL CHECK (movement_type IN ('contribution', 'withdrawal')),
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  movement_date date NOT NULL DEFAULT current_date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (household_id, goal_id)
    REFERENCES public.goals (household_id, id) ON DELETE CASCADE
);

CREATE TABLE public.provisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households (id) ON DELETE CASCADE,
  name text NOT NULL,
  target_amount numeric(14, 2) NOT NULL CHECK (target_amount > 0),
  current_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
  monthly_contribution numeric(14, 2) NOT NULL DEFAULT 0 CHECK (monthly_contribution >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (household_id, id)
);

CREATE TABLE public.provision_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  household_id uuid NOT NULL REFERENCES public.households (id) ON DELETE CASCADE,
  provision_id uuid NOT NULL,
  movement_type text NOT NULL CHECK (movement_type IN ('contribution', 'withdrawal')),
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  movement_date date NOT NULL DEFAULT current_date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (household_id, provision_id)
    REFERENCES public.provisions (household_id, id) ON DELETE CASCADE
);

CREATE INDEX transactions_household_date_idx
  ON public.transactions (household_id, transaction_date DESC);
CREATE INDEX transactions_household_card_idx
  ON public.transactions (household_id, card_id);
CREATE INDEX assets_household_type_idx
  ON public.assets (household_id, asset_type);
CREATE INDEX asset_valuations_household_date_idx
  ON public.asset_valuations (household_id, valuation_date DESC);

CREATE OR REPLACE FUNCTION public.is_household_member(target_household_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.household_members
    WHERE household_id = target_household_id
      AND user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION public.is_household_owner(target_household_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.household_members
    WHERE household_id = target_household_id
      AND user_id = (SELECT auth.uid())
      AND role = 'owner'
  );
$$;

REVOKE ALL ON FUNCTION public.is_household_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_household_owner(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_household_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_household_owner(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  new_household_id uuid;
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;

  INSERT INTO public.households (owner_user_id)
  VALUES (NEW.id)
  ON CONFLICT (owner_user_id) DO UPDATE SET owner_user_id = EXCLUDED.owner_user_id
  RETURNING id INTO new_household_id;

  INSERT INTO public.household_members (household_id, user_id, role)
  VALUES (new_household_id, NEW.id, 'owner')
  ON CONFLICT (household_id, user_id) DO NOTHING;

  INSERT INTO public.categories (household_id, name, type)
  VALUES
    (new_household_id, 'Salário', 'income'),
    (new_household_id, 'Outras receitas', 'income'),
    (new_household_id, 'Alimentação', 'expense'),
    (new_household_id, 'Transporte', 'expense'),
    (new_household_id, 'Moradia', 'expense'),
    (new_household_id, 'Saúde', 'expense'),
    (new_household_id, 'Educação', 'expense'),
    (new_household_id, 'Dízimo', 'expense'),
    (new_household_id, 'Assinaturas', 'expense'),
    (new_household_id, 'Investimentos', 'investment'),
    (new_household_id, 'Transferências', 'transfer')
  ON CONFLICT (household_id, name, type) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

INSERT INTO public.profiles (id, email, created_at)
SELECT id, email, created_at
FROM auth.users
ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;

INSERT INTO public.households (owner_user_id)
SELECT id
FROM auth.users
ON CONFLICT (owner_user_id) DO NOTHING;

INSERT INTO public.household_members (household_id, user_id, role)
SELECT id, owner_user_id, 'owner'
FROM public.households
ON CONFLICT (household_id, user_id) DO NOTHING;

INSERT INTO public.categories (household_id, name, type)
SELECT household_id, defaults.name, defaults.type
FROM public.household_members AS memberships
CROSS JOIN (
  VALUES
    ('Salário', 'income'),
    ('Outras receitas', 'income'),
    ('Alimentação', 'expense'),
    ('Transporte', 'expense'),
    ('Moradia', 'expense'),
    ('Saúde', 'expense'),
    ('Educação', 'expense'),
    ('Dízimo', 'expense'),
    ('Assinaturas', 'expense'),
    ('Investimentos', 'investment'),
    ('Transferências', 'transfer')
) AS defaults(name, type)
ON CONFLICT (household_id, name, type) DO NOTHING;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));
GRANT SELECT ON public.profiles TO authenticated;

ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
CREATE POLICY households_select_member
  ON public.households FOR SELECT TO authenticated
  USING (public.is_household_member(id));
CREATE POLICY households_update_owner
  ON public.households FOR UPDATE TO authenticated
  USING (public.is_household_owner(id))
  WITH CHECK (
    public.is_household_owner(id)
    AND owner_user_id = (SELECT auth.uid())
  );
GRANT SELECT, UPDATE ON public.households TO authenticated;

ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY household_members_select_member
  ON public.household_members FOR SELECT TO authenticated
  USING (public.is_household_member(household_id));
CREATE POLICY household_members_insert_owner
  ON public.household_members FOR INSERT TO authenticated
  WITH CHECK (public.is_household_owner(household_id));
CREATE POLICY household_members_delete_owner
  ON public.household_members FOR DELETE TO authenticated
  USING (
    public.is_household_owner(household_id)
    AND role <> 'owner'
  );
GRANT SELECT, INSERT, DELETE ON public.household_members TO authenticated;

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'categories',
    'cards',
    'fixed_expenses',
    'transactions',
    'assets',
    'asset_valuations',
    'goals',
    'goal_movements',
    'provisions',
    'provision_movements'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (public.is_household_member(household_id))',
      table_name || '_select_member',
      table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (public.is_household_member(household_id))',
      table_name || '_insert_member',
      table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (public.is_household_member(household_id)) WITH CHECK (public.is_household_member(household_id))',
      table_name || '_update_member',
      table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (public.is_household_member(household_id))',
      table_name || '_delete_member',
      table_name
    );
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', table_name);
  END LOOP;
END;
$$;
