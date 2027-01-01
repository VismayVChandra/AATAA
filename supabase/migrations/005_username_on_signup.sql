-- 005_username_on_signup.sql
-- Store the guided @handle chosen in the signup form atomically on profile
-- creation. The client pre-checks availability, but two signups can race, so
-- a duplicate/invalid handle must NEVER break account creation: in that case
-- the profile is created without a username and the app prompts to claim one.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  uname text;
  base_name text;
  base_emoji text;
begin
  uname := nullif(new.raw_user_meta_data ->> 'username', '');
  base_name := coalesce(
    nullif(new.raw_user_meta_data ->> 'display_name', ''),
    split_part(new.email, '@', 1)
  );
  base_emoji := coalesce(nullif(new.raw_user_meta_data ->> 'avatar_emoji', ''), '🎮');

  if uname is not null and uname ~ '^[a-z0-9_]{3,20}$'
     and not exists (select 1 from public.profiles where username = uname) then
    begin
      insert into public.profiles (id, display_name, avatar_emoji, username)
      values (new.id, base_name, base_emoji, uname)
      on conflict (id) do nothing;
    exception when unique_violation then
      -- raced with another signup for the same handle: create without it
      insert into public.profiles (id, display_name, avatar_emoji)
      values (new.id, base_name, base_emoji)
      on conflict (id) do nothing;
    end;
  else
    insert into public.profiles (id, display_name, avatar_emoji)
    values (new.id, base_name, base_emoji)
    on conflict (id) do nothing;
  end if;

  return new;
end;
$$;
