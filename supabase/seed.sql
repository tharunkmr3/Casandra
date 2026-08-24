-- ============================================================================
-- Folio — demo Career Vault
-- Sign in with  demo@folio.app  /  folio123
-- ============================================================================

do $$
declare
  uid uuid := '11111111-1111-4111-8111-111111111111';
  r_wt uuid; r_cap uuid; r_frog uuid;
  p_pfg uuid; p_ds uuid; p_oss uuid;
begin

-- --- auth user -------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token,
  email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
  'demo@folio.app', crypt('folio123', gen_salt('bf')),
  now(), '{"provider":"email","providers":["email"]}',
  '{"full_name":"Tharun Mallavarapu"}',
  now(), now(), '', '', '', ''
);

insert into auth.identities (
  provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
) values (
  uid::text, uid,
  format('{"sub":"%s","email":"demo@folio.app","email_verified":true}', uid)::jsonb,
  'email', now(), now(), now()
);

-- --- profile ---------------------------------------------------------------
update profiles set
  handle    = 'tharun',
  full_name = 'Tharun Mallavarapu',
  headline  = 'Principal Product Designer',
  summary   = 'Product designer working at the seam of financial services and '
           || 'design systems. I take ambiguous, regulated problems and ship '
           || 'interfaces that measurably move money-critical behaviour.',
  location  = 'Charlottesville, VA',
  email     = 'tharun@folio.app',
  website   = 'tharun.design'
where id = uid;

insert into links (profile_id, kind, label, url, sort_index) values
  (uid, 'portfolio', 'tharun.design',              'https://tharun.design', 0),
  (uid, 'linkedin',  'linkedin.com/in/tharun',     'https://linkedin.com/in/tharun', 1),
  (uid, 'github',    'github.com/tharun',          'https://github.com/tharun', 2);

-- --- roles -----------------------------------------------------------------
insert into roles (profile_id, company, title, location, start_date, end_date, summary, team_size, reports, sort_index)
values (uid, 'WillowTree', 'Principal Product Designer', 'Charlottesville, VA',
        '2021-03-01', null,
        'Design lead across financial services engagements. Own design strategy '
        || 'for the firm''s largest retirement and banking clients.', 9, 4, 0)
returning id into r_wt;

insert into roles (profile_id, company, title, location, start_date, end_date, summary, team_size, reports, sort_index)
values (uid, 'Capital One', 'Senior Product Designer', 'Richmond, VA',
        '2018-06-01', '2021-02-01',
        'Card servicing and money movement. Shipped the disputes experience used '
        || 'across the consumer app.', 6, 0, 1)
returning id into r_cap;

insert into roles (profile_id, company, title, location, start_date, end_date, summary, team_size, reports, sort_index)
values (uid, 'frog', 'Product Designer', 'Austin, TX',
        '2016-01-01', '2018-05-01',
        'Consultancy work across healthcare, mobility and consumer fintech.', 4, 0, 2)
returning id into r_frog;

-- --- projects --------------------------------------------------------------
insert into projects (profile_id, role_id, name, kind, your_role, url, summary, start_date, end_date, sort_index)
values (uid, r_wt, 'Principal Financial — retirement redesign', 'case_study',
        'Design lead', 'https://tharun.design/work/principal',
        'Rebuilt the enrollment and contribution experience for 4.1M retirement '
        || 'participants across web and native.', '2022-04-01', '2023-11-01', 0)
returning id into p_pfg;

insert into projects (profile_id, role_id, name, kind, your_role, url, summary, start_date, end_date, sort_index)
values (uid, r_wt, 'Meridian Design System', 'product',
        'System architect', 'https://tharun.design/work/meridian',
        'Cross-client design system with tokens, accessibility primitives and a '
        || 'Figma-to-code pipeline.', '2021-09-01', null, 1)
returning id into p_ds;

insert into projects (profile_id, role_id, name, kind, your_role, url, summary, start_date, end_date, sort_index)
values (uid, null, 'contrast-kit', 'open_source',
        'Author', 'https://github.com/tharun/contrast-kit',
        'A small library for auditing WCAG contrast across design tokens.',
        '2020-02-01', null, 2)
returning id into p_oss;

-- --- achievements (the evidence) ------------------------------------------
insert into achievements (profile_id, role_id, project_id, headline, detail, ownership,
  team_size, metric_label, metric_value, metric_unit, metric_direction, metric_baseline,
  users_affected, timeframe, tags, skills, occurred_on, sort_index) values

(uid, r_wt, p_pfg,
 'Rebuilt retirement enrollment end to end',
 'Enrollment was a 14-step form with a 38% completion rate. I ran the discovery, '
 || 'restructured it into a 4-step progressive flow with smart defaults derived from '
 || 'employer plan data, and drove the rollout across web and two native apps.',
 'led', 9, 'Enrollment completion', 31, '%', 'increase', 'from 38% to 69%',
 '4.1M retirement participants', 'over three quarters',
 '{fintech,retirement,onboarding,regulated,forms}',
 '{"Design strategy","User research","Prototyping","Design systems"}',
 '2023-06-01', 0),

(uid, r_wt, p_pfg,
 'Cut contribution-change support tickets',
 'Participants could not tell whether a contribution change had actually taken '
 || 'effect. I introduced a state model and confirmation pattern that made pending '
 || 'versus effective changes legible.',
 'led', 4, 'Support tickets', 42, '%', 'decrease', 'from 11.2k to 6.5k per quarter',
 '4.1M retirement participants', 'in the two quarters after launch',
 '{fintech,support,information-architecture,regulated}',
 '{"Interaction design","Content design","Service design"}',
 '2023-09-01', 1),

(uid, r_wt, p_ds,
 'Built Meridian, a cross-client design system',
 'Designed the token architecture and accessibility primitives, and set up the '
 || 'Figma-to-code pipeline so component parity was enforced in CI rather than by review.',
 'led', 6, 'Design-to-dev handoff time', 60, '%', 'decrease', 'from ~5 days to ~2 days',
 '7 client engineering teams', 'first year of adoption',
 '{design-systems,accessibility,tooling,platform}',
 '{"Design systems","Figma","Tokens","Accessibility","TypeScript"}',
 '2022-08-01', 2),

(uid, r_wt, null,
 'Grew and led the financial services design practice',
 'Hired and mentored four designers, established the critique and research '
 || 'operating model now used across the account.',
 'led', 9, 'Team size', 4, ' designers hired', 'absolute', null,
 null, 'over two years',
 '{leadership,hiring,mentorship}',
 '{"Team leadership","Mentorship","Hiring"}',
 '2023-01-01', 3),

(uid, r_cap, null,
 'Shipped the card disputes experience',
 'Took disputes from a call-center-only process to self-serve in the consumer app, '
 || 'including the evidence-upload flow and status tracking.',
 'led', 6, 'Disputes filed in-app', 3.2, 'x', 'increase', 'from 9% to 29% of all disputes',
 '62M cardholders', 'within a year of launch',
 '{fintech,payments,self-service,regulated}',
 '{"Interaction design","Prototyping","User research"}',
 '2020-05-01', 4),

(uid, r_cap, null,
 'Reduced money-movement errors with a review step',
 'Introduced a pre-send review pattern for transfers after research showed users '
 || 'could not distinguish account nicknames.',
 'co_led', 3, 'Misdirected transfers', 27, '%', 'decrease', null,
 '62M cardholders', 'six months post-launch',
 '{fintech,payments,error-prevention}',
 '{"Interaction design","User research"}',
 '2019-11-01', 5),

(uid, r_frog, null,
 'Designed a remote patient monitoring app',
 'Consultancy engagement for a medical device client; owned the patient-facing '
 || 'app from concept through FDA-adjacent design controls.',
 'contributed', 4, 'Daily adherence', 18, '%', 'increase', null,
 '30k patients in pilot', 'across a six-month pilot',
 '{healthcare,mobile,regulated}',
 '{"Interaction design","Prototyping"}',
 '2017-08-01', 6),

(uid, null, p_oss,
 'Published contrast-kit',
 'An open-source auditor that walks a token file and reports every WCAG contrast '
 || 'failure, with a CI mode.',
 'led', null, 'GitHub stars', 1400, null, 'absolute', null,
 null, 'since 2020',
 '{open-source,accessibility,tooling}',
 '{"TypeScript","Accessibility","Design systems"}',
 '2020-02-01', 7);

-- --- skills ----------------------------------------------------------------
insert into skills (profile_id, name, category, years, is_core) values
  (uid, 'Design systems',   'craft',      8, true),
  (uid, 'Interaction design','craft',    10, true),
  (uid, 'User research',    'craft',      9, true),
  (uid, 'Prototyping',      'craft',      9, true),
  (uid, 'Accessibility',    'craft',      7, true),
  (uid, 'Design strategy',  'craft',      6, true),
  (uid, 'Team leadership',  'leadership', 5, true),
  (uid, 'Mentorship',       'leadership', 6, false),
  (uid, 'Figma',            'tool',      10, false),
  (uid, 'TypeScript',       'language',   5, false),
  (uid, 'React',            'framework',  4, false),
  (uid, 'Fintech',          'domain',     8, true),
  (uid, 'Healthcare',       'domain',     3, false);

-- --- education -------------------------------------------------------------
insert into education (profile_id, school, degree, field, start_date, end_date, sort_index)
values (uid, 'Virginia Tech', 'B.S.', 'Human-Centered Design', '2011-08-01', '2015-05-01', 0);

-- --- evidence --------------------------------------------------------------
insert into evidence (profile_id, achievement_id, kind, title, url, body, sort_index)
select uid, a.id, 'link', 'Case study — Principal Financial',
       'https://tharun.design/work/principal', '', 0
from achievements a where a.profile_id = uid and a.sort_index = 0;

insert into evidence (profile_id, achievement_id, kind, title, url, body, sort_index)
select uid, a.id, 'link', 'Meridian system documentation',
       'https://tharun.design/work/meridian', '', 0
from achievements a where a.profile_id = uid and a.sort_index = 2;

insert into evidence (profile_id, achievement_id, kind, title, url, body, sort_index)
select uid, a.id, 'link', 'github.com/tharun/contrast-kit',
       'https://github.com/tharun/contrast-kit', '', 0
from achievements a where a.profile_id = uid and a.sort_index = 7;

end $$;
