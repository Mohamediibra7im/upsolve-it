# Upsolve It user guide

This guide is for people who use [Upsolve It](https://upsolve-it.hnuicpc.tech). It shows how to set up an account, train, and come back to the problems you missed.

## Contents

1. [Getting started](#getting-started)
2. [Training sessions](#training-sessions)
3. [The solve workspace](#the-solve-workspace)
4. [The upsolve queue](#the-upsolve-queue)
5. [The daily problem and streak](#the-daily-problem-and-streak)
6. [Rooms](#rooms)
7. [Friends](#friends)
8. [Statistics and reviews](#statistics-and-reviews)
9. [Contest calendar](#contest-calendar)
10. [AtCoder](#atcoder)
11. [Weekly email reminder](#weekly-email-reminder)
12. [Profile and settings](#profile-and-settings)
13. [Help](#help)

## Getting started

### Create an account

Sign-up has three steps, on one page:

1. **Your account.** Choose a username (3 to 24 letters, digits or underscores), type your email, and choose a password. A password needs at least 8 characters, with a lowercase letter, an uppercase letter, a number and a symbol.
2. **Confirm your email.** We send a 6-digit code to your address. It lasts 10 minutes. Type it in. If nothing arrives, you can send it again after a minute, or change the address.
3. **Add a judge.** Connect Codeforces, AtCoder, or both. One verified judge is enough to start.

### Verify a judge handle

We check that each handle is really yours. We never ask for your Codeforces or AtCoder password.

1. Type your handle and choose Connect.
2. The page shows a short code with a clock. The same code works for both judges while the clock runs.
3. Paste the code into the **First name** field of your Codeforces profile, or the **Affiliation** field of your AtCoder profile, and save.
4. Come back and choose Verify. When it passes, put your old value back on the judge.

If the code runs out of time, get a new one on the same page.

### Change or remove a verified handle

- Open Settings, then Judges, and choose Change. Your old handle stays verified until you verify the new one, and you can cancel at any time.
- You need your password to add, change or remove a Codeforces handle, because a verified handle can be used to reset your password.
- You can remove a handle while another judge is verified. Your only verified handle can be changed, not removed.

### Log in and reset your password

- Log in with your username or your email, and your password.
- If your account is older than this sign-up, your username is your Codeforces handle.
- Forgot your password? Choose "Forgot password?" on the login page and type your username or email. We mail a 6-digit code. It works for 10 minutes and only once. Then you choose a new password.
- If your account has no confirmed email, you prove it with a code in the First name field of your Codeforces profile.
- A new password ends every session that was signed in with the old one.
- To update your Codeforces rating on the site, open the account menu in the top bar and choose Sync profile.

## Training sessions

A session is a set of problems with a clock. Open Training in the top bar.

### Training modes

| Mode | Problems | Minutes | What it is for |
| --- | --- | --- | --- |
| Ladder | 4 | 120 | Climb level by level. There are 110 levels, with target ratings from 900 to 4050. |
| Weakness | 4 | 120 | Topics where your past sessions left problems unsolved or solved slowly. |
| Speed round | 4 | 52 | A shorter set, 400 to 100 below your rating. |
| Contest | 4 | 120 | 200 either side of your rating. Names, topics and ratings stay hidden while the session runs. |
| Endurance | 6 to 8 | 180 to 240 | A longer set within 100 of your rating. |

Ladder and Weakness use the level you choose. Speed round, Contest and Endurance work from your own Codeforces rating. Weakness needs a few finished sessions first. Until then it gives you ladder problems.

### Start a session

1. Pick a mode.
2. Set your level with the lower and higher buttons, or choose "Use recommended level".
3. Pick topics if you want. The set is then limited to them.
4. Choose Show ratings or Hide ratings.
5. Choose "Generate a set". If you do not like it, generate another.
6. Choose "Start session", or "Start with friends" to open a [room](#rooms).

### During a session

- Open a problem to read it and write your code in [the solve workspace](#the-solve-workspace).
- Your verdicts come from the judge. Press the refresh button beside the clock to read them. This also happens by itself when you come back to the tab.
- You can take a break. A session has 15 minutes of break in total. The clock is paused and the problems are covered. If you come back early, the time you did not use is returned.
- Finish session saves your results. Unsolved problems go to your upsolve queue.
- Discard throws the session away. This cannot be undone.

After you finish, you get a review. For each problem it shows the result, the number of attempts, and your time against a target time. Every saved session stays under Reviews in the top bar.

## The solve workspace

The workspace lets you read and test a problem on the site. It opens in a training session and on the daily page. You can also try it with no account on the Try it page.

- **Problem.** The statement and its sample cases.
- **Code.** An editor that keeps your code on this device. You can tidy the layout of your code with one button. The languages are C++ 20, C++ 17, Python, Java, Go and TypeScript.
- **Test cases.** Run your code on the samples, and add cases of your own. A pass here is a check against the samples. It is not the judge's verdict.
- **Submit.** The site copies your code and opens the judge's submit page. You paste it there and press the judge's own Submit. The site cannot submit for you.

## The upsolve queue

The queue keeps every problem you still owe. Open Upsolve in the top bar.

### Where the problems come from

- Problems you did not solve in a training session.
- Problems you tried and did not solve in Codeforces contests in the last 90 days. Gym contests are left out.
- From each of those contests, the first problem you never submitted to. It is marked "not tried yet".
- AtCoder contests too, when your AtCoder username is saved.
- Any problem you add yourself by pasting its link.

The queue is grouped by round: the session or contest each problem came from.

### Sync

Choose "Sync queue". The site reads your submissions from the judge. A problem is marked solved as soon as an accepted submission appears. New problems from recent contests are added in the same step.

### Notes, filters and removing

- Write a note on any problem: why it failed, the key idea, a link to the editorial.
- Filter the queue by rating and by tag.
- Remove a problem you do not want. A later sync will not bring it back.

### Solving a problem again

A problem you solved comes back so the idea stays with you.

- 7 days after the site marks it solved, it is marked "Re-solve due".
- Solve it again on the judge after that date, then sync. An accepted submission from before the date does not count.
- 30 days after you pass that re-solve, it comes back one last time.
- You can choose Skip to end this for a problem.

## The daily problem and streak

Every day there is one problem from Codeforces and one from AtCoder. They are the same for everyone, and each rating is drawn at random. Open them from the flame in the top bar.

- Solve either one on that day to keep your streak. A day is a UTC day.
- You need a connected Codeforces or AtCoder handle.
- The page looks for your accepted submission every two minutes. An AtCoder accept can take several hours to reach us. It still counts for the day it was accepted.
- The flame menu has a calendar of the days you kept. You can open an earlier day for practice. That does not change your streak.

## Rooms

A room lets you and your friends train on the same set with the same clock.

1. On the training page, generate a set and choose "Start with friends".
2. Copy the invite link and send it. A room holds up to 8 people. They need an account.
3. When everyone is in, the person who opened the room gives the start. The clock starts 10 seconds later. Nobody can join after the start.
4. The room shows the standings: who solved more comes first, then who got there earlier.

Ending and leaving:

- To end the room early, ask for a vote. Everyone gets 60 seconds to agree. If all agree, the room ends and every session is saved. If not, it goes on, and you can ask again in 5 minutes.
- You can leave alone. Your session is saved as it stands, and you cannot come back to that room.
- A room has no breaks, because the clock is shared.
- An invite link stops working after two days.

## Friends

Open Friends in the top bar.

- Add a friend by their Codeforces handle. They need an Upsolve It account.
- You can accept or decline a request, cancel one you sent, and remove a friend.
- **Upsolve standings.** You and your friends, ranked by upsolve streak, then by the shorter queue.
- **Shared problems.** Open a friend to see the problems you both still owe.
- **Their progress.** Each friend's sessions, solved problems and rating.
- A green dot shows a friend who is online.

## Statistics and reviews

- **Overview** is your home page. It shows what to do next, your queue, the daily problem and your streaks.
- **Statistics** shows your performance over time, how often you solve each rating, your results by mode, and your most practised topics. It also lists your session history. You can delete a session there.
- **Reviews** lists every finished session. Open one to see its problems again.

## Contest calendar

The Contests page lists every Codeforces and AtCoder round that has not started yet. You do not need an account to see it. After a round, sync your upsolve queue. The problems you tried and did not solve land there.

## AtCoder

- Connect and verify AtCoder at sign-up, or add your AtCoder handle later in Settings, under Judges.
- With a username saved, training sets mix in AtCoder problems at random. Their ratings are estimates on the Codeforces scale, shown with a dotted underline.
- Sets drawn by topic come from Codeforces only, because AtCoder problems have no topics. This includes Weakness mode.
- An AtCoder result can take several hours to reach us. If you were accepted during a session and the review says unsolved, open Reviews again later. The accept is added then, and the session is scored again.
- Problems you solved on AtCoder are marked Solved in the Problems list, like the ones from Codeforces. A new one gets its mark when AtCoder's result reaches us.
- You do not have to wait for that mark. Open the problem, press Check my result, then I got AC. The problem shows Solved, waiting for AtCoder until the real result takes over. If none comes in two days, the mark goes away. It is only a mark: streaks, sessions and statistics count real results alone.
- Your AtCoder contests feed the upsolve queue.
- One of the two daily problems is from AtCoder.

## Weekly email reminder

One email a week lists the problems still waiting in your upsolve queue.

- It is off until you turn it on, on the Upsolve page or in Settings under Email.
- It needs a confirmed account email.
- Your status is refreshed first, so a solved problem is never listed. Nothing is sent when the queue is clear.
- Every email has a link to stop them.

## Profile and settings

### Your profile

Your profile has three tabs: Overview, Achievements and Activity. Activity shows your five most recent sessions.

### Public profile

Your public profile is off until you turn it on in Settings, under Privacy.

- It needs a verified Codeforces handle. The link is `/u/<your Codeforces handle>`.
- Anyone with the link can see your name, bio, links and avatar, and your rating, streaks and practice activity.
- Your email and problem history stay private.

### Settings

- **Profile.** Display name, bio, links, and your avatar: your Codeforces photo or a drawn one.
- **Judges.** Connect, verify, change or remove your Codeforces and AtCoder handles.
- **Account.** Add, confirm or change your account email, and change your password. You need your current password to set a new one or to change your email. A new email gets a 6-digit code, and your old one stays until you type it.
- **Email.** The weekly reminder.
- **Privacy.** The public profile.
- **Session.** Sign out on this device, or delete your account. Deleting needs your username and password, removes your sessions, queue, streaks, friends and profile, and cannot be undone.

## Help

- The [FAQ](https://upsolve-it.hnuicpc.tech/faq) answers common questions.
- The [contact page](https://upsolve-it.hnuicpc.tech/contact) lists the ways to reach us. To report a bug or ask for a feature, open an issue on [GitHub](https://github.com/Mohamediibra7im/upsolve-it/issues).
- Announcements from the team show in a bar under the top bar.
