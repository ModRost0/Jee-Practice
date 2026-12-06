-- Initial relational foundation. User-owned rows are scoped by auth.uid().
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  slug text not null,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  constraint subjects_owner_slug_unique unique nulls not distinct (owner_id, slug)
);

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete cascade,
  name text not null,
  slug text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint chapters_subject_slug_unique unique (subject_id, slug)
);

create table public.topics (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  name text not null,
  slug text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint topics_chapter_slug_unique unique (chapter_id, slug)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  filename text not null,
  storage_path text not null,
  mime_type text not null check (mime_type = 'application/pdf'),
  size_bytes bigint not null check (size_bytes > 0),
  page_count integer check (page_count is null or page_count > 0),
  status text not null default 'uploaded'
    check (status in ('uploaded','queued','processing','review_required','completed','failed')),
  checksum_sha256 text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, storage_path)
);
create index documents_owner_created_idx on public.documents(owner_id, created_at desc);
create index documents_status_idx on public.documents(status);

create table public.document_pages (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  page_number integer not null check (page_number > 0),
  width_points numeric,
  height_points numeric,
  rendered_image_path text,
  extracted_text text,
  layout_data jsonb not null default '{}'::jsonb,
  processing_status text not null default 'pending'
    check (processing_status in ('pending','processing','completed','failed')),
  created_at timestamptz not null default now(),
  unique (document_id, page_number)
);

create table public.processing_jobs (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  job_type text not null,
  status text not null default 'queued'
    check (status in ('queued','running','retrying','completed','failed','cancelled')),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 3 check (max_attempts > 0),
  idempotency_key text not null unique,
  error_code text,
  error_message text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);
create index processing_jobs_owner_status_idx on public.processing_jobs(owner_id, status);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  chapter_id uuid references public.chapters(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  question_type text not null default 'single_correct'
    check (question_type in ('single_correct','multiple_correct','numerical','integer','matching','comprehension','assertion_reason','matrix')),
  examination text check (examination in ('jee_main','jee_advanced','other')),
  year integer check (year is null or year between 1960 and 2100),
  difficulty text check (difficulty in ('easy','medium','hard','unknown')),
  extracted_text text,
  normalized_text text,
  mathematical_expressions text[] not null default '{}',
  solution_text text,
  answer_key jsonb,
  answer_key_verified boolean not null default false,
  ocr_confidence numeric check (ocr_confidence is null or ocr_confidence between 0 and 1),
  verification_status text not null default 'pending'
    check (verification_status in ('pending','needs_review','approved','rejected')),
  provenance jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index questions_owner_subject_chapter_idx on public.questions(owner_id, subject_id, chapter_id);
create index questions_owner_created_idx on public.questions(owner_id, created_at desc);
create index questions_normalized_text_idx on public.questions using gin (to_tsvector('simple', coalesce(normalized_text, '')));

create table public.question_images (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  page_start integer not null check (page_start > 0),
  page_end integer not null check (page_end >= page_start),
  crop_x numeric not null check (crop_x >= 0 and crop_x <= 1),
  crop_y numeric not null check (crop_y >= 0 and crop_y <= 1),
  crop_width numeric not null check (crop_width > 0 and crop_width <= 1),
  crop_height numeric not null check (crop_height > 0 and crop_height <= 1),
  storage_path text not null,
  image_role text not null default 'question'
    check (image_role in ('question','diagram','option','solution','page_region')),
  created_at timestamptz not null default now()
);

create table public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  option_key text not null,
  option_text text,
  image_path text,
  sort_order integer not null default 0,
  is_correct boolean,
  created_at timestamptz not null default now(),
  unique (question_id, option_key)
);

create table public.question_tags (
  question_id uuid not null references public.questions(id) on delete cascade,
  tag text not null,
  created_at timestamptz not null default now(),
  primary key (question_id, tag)
);

create table public.question_sources (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  source_reference text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  unique (question_id, document_id, source_reference)
);

create table public.test_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  examination text not null default 'custom'
    check (examination in ('jee_main','jee_advanced','custom')),
  status text not null default 'draft'
    check (status in ('draft','in_progress','submitted','evaluated','abandoned')),
  duration_seconds integer check (duration_seconds is null or duration_seconds > 0),
  marking_scheme jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.test_questions (
  id uuid primary key default gen_random_uuid(),
  test_session_id uuid not null references public.test_sessions(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  position integer not null check (position > 0),
  section_name text,
  marks_positive numeric not null default 4,
  marks_negative numeric not null default 0,
  unique (test_session_id, position),
  unique (test_session_id, question_id)
);

create table public.question_attempts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  test_session_id uuid references public.test_sessions(id) on delete set null,
  response jsonb,
  is_correct boolean,
  is_skipped boolean not null default false,
  time_spent_seconds integer check (time_spent_seconds is null or time_spent_seconds >= 0),
  attempted_at timestamptz not null default now()
);
create index question_attempts_owner_date_idx on public.question_attempts(owner_id, attempted_at desc);
create index question_attempts_owner_question_idx on public.question_attempts(owner_id, question_id);

create table public.user_bookmarks (
  owner_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, question_id)
);

create table public.user_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_chapter_statistics (
  owner_id uuid not null references auth.users(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  attempted_count integer not null default 0,
  correct_count integer not null default 0,
  total_time_seconds bigint not null default 0,
  last_attempted_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (owner_id, chapter_id),
  check (correct_count <= attempted_count)
);

create table public.user_settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('light','dark','system')),
  revision_intervals_days integer[] not null default '{1,3,7,14,30}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RLS is enabled for all application tables.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','subjects','chapters','topics','documents','document_pages',
    'processing_jobs','questions','question_images','question_options',
    'question_tags','question_sources','test_sessions','test_questions',
    'question_attempts','user_bookmarks','user_notes','user_chapter_statistics','user_settings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create policy "profile owner access" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());
create policy "subject read visible" on public.subjects
  for select using (owner_id = auth.uid() or is_system);
create policy "subject owner insert" on public.subjects
  for insert with check (owner_id = auth.uid() and not is_system);
create policy "subject owner update" on public.subjects
  for update using (owner_id = auth.uid() and not is_system)
  with check (owner_id = auth.uid() and not is_system);
create policy "subject owner delete" on public.subjects
  for delete using (owner_id = auth.uid() and not is_system);
create policy "chapter visible" on public.chapters for select using (
  owner_id = auth.uid() or exists (
    select 1 from public.subjects s where s.id = subject_id and s.is_system
  )
);
create policy "chapter owner manage" on public.chapters for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "topic visible" on public.topics for select using (exists (
  select 1 from public.chapters c where c.id = chapter_id and (
    c.owner_id = auth.uid() or exists (
      select 1 from public.subjects s where s.id = c.subject_id and s.is_system
    )
  )
));
create policy "topic owner manage" on public.topics for all
  using (exists (select 1 from public.chapters c where c.id = chapter_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from public.chapters c where c.id = chapter_id and c.owner_id = auth.uid()));

create policy "documents owner manage" on public.documents for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "pages owner manage" on public.document_pages for all
  using (exists (select 1 from public.documents d where d.id = document_id and d.owner_id = auth.uid()))
  with check (exists (select 1 from public.documents d where d.id = document_id and d.owner_id = auth.uid()));
create policy "jobs owner manage" on public.processing_jobs for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "questions owner manage" on public.questions for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "question images owner manage" on public.question_images for all
  using (exists (select 1 from public.questions q where q.id = question_id and q.owner_id = auth.uid()))
  with check (exists (select 1 from public.questions q where q.id = question_id and q.owner_id = auth.uid()));
create policy "options owner manage" on public.question_options for all
  using (exists (select 1 from public.questions q where q.id = question_id and q.owner_id = auth.uid()))
  with check (exists (select 1 from public.questions q where q.id = question_id and q.owner_id = auth.uid()));
create policy "tags owner manage" on public.question_tags for all
  using (exists (select 1 from public.questions q where q.id = question_id and q.owner_id = auth.uid()))
  with check (exists (select 1 from public.questions q where q.id = question_id and q.owner_id = auth.uid()));
create policy "sources owner manage" on public.question_sources for all
  using (
    exists (select 1 from public.questions q where q.id = question_id and q.owner_id = auth.uid())
    and exists (select 1 from public.documents d where d.id = document_id and d.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.questions q where q.id = question_id and q.owner_id = auth.uid())
    and exists (select 1 from public.documents d where d.id = document_id and d.owner_id = auth.uid())
  );
create policy "test sessions owner manage" on public.test_sessions for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "test questions owner manage" on public.test_questions for all
  using (exists (select 1 from public.test_sessions t where t.id = test_session_id and t.owner_id = auth.uid()))
  with check (exists (select 1 from public.test_sessions t where t.id = test_session_id and t.owner_id = auth.uid()));
create policy "attempt owner manage" on public.question_attempts for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "bookmark owner manage" on public.user_bookmarks for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "note owner manage" on public.user_notes for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "chapter stats owner manage" on public.user_chapter_statistics for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "settings owner manage" on public.user_settings for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('question-pdfs', 'question-pdfs', false, 52428800, array['application/pdf']),
  ('question-assets', 'question-assets', false, 15728640, array['image/png','image/jpeg','image/webp'])
on conflict (id) do nothing;
create policy "private PDF owner access" on storage.objects for all
  using (bucket_id = 'question-pdfs' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'question-pdfs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "private asset owner access" on storage.objects for all
  using (bucket_id = 'question-assets' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'question-assets' and (storage.foldername(name))[1] = auth.uid()::text);
