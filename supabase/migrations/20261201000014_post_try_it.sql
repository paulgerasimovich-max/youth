-- «Try it» — отдельная строка ежедневного поста: одно конкретное дело на сегодня и ободрение.
-- Это не «мысль лидера» (note): в приложении она показывается отдельным блоком без имени и аватарки автора.
-- Правила доступа те же, что у остального текста поста: пишет лидер, участник читает после выхода поста.
alter table public.daily_posts add column try_it text check (char_length(try_it) <= 600);

grant insert (try_it), update (try_it) on public.daily_posts to authenticated;
