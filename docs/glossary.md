# Glossary

| Term (UI, French)             | Code                                     | Meaning                                                                                                                                |
| ----------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Bâton                         | `Baton`, `BatonGiven`                    | A tally mark given to the author of a bad joke. Drawn in groups of five, the fifth crossing the four others.                           |
| Mettre un bâton               | `giveBaton`                              | Record a bad joke: who told it, the quote, optional context, date and witnesses.                                                       |
| Annuler                       | `undoBaton`, `BatonUndone`               | Take a bâton back within 60 seconds. It stays in the log and stops counting.                                                           |
| Auto-dénonciation, auto-bâton | giver = target                           | Giving yourself a bâton. Max 2 a day, outside the giver's daily limit.                                                                 |
| Témoin                        | `witnesses`                              | Teammates who heard the joke. They may still rate it.                                                                                  |
| Indice de Pourritude          | `Rating` 1–5                             | How bad the joke is: 1 « Ça passe… presque drôle », 2 « Mou du genou », 3 « Pourri », 4 « Infect », 5 « Légendaire, à encadrer ».      |
| Noter                         | `rateJoke`, `JokeRated`, `RatingChanged` | One rating per person and joke, changeable for 30 days. The author cannot rate; the giver can (#67).                                   |
| Score de classement           | `bayesianScore`                          | Bayesian average `(v/(v+3))·R + (3/(v+3))·3`, so one vote of 5 does not beat many votes of 4.                                          |
| Top 10                        | `top()`                                  | The ten worst jokes by score, at least 4 votes, by period (7 jours, mois, année, depuis le début).                                     |
| Étoile                        | `Star`, `StarGiven`, `giveStar`          | A blunder, often technical: a big bug left in prod, an expensive service left running. Who and why, no vote. Undoable for 60 seconds.  |
| Tableau                       | `board()`                                | Home screen: one row of bâtons per member.                                                                                             |
| Compte relié                  | `MemberLinked`, `linkAccount`            | The sign-in account (Cloudflare Access) tied to a member, for good. « C'est moi » claims an existing member.                           |
| Photo de profil               | `AvatarChanged`, `AvatarRemoved`         | A member's own photo, shown instead of the initials everywhere. Only its hash is in the log; not in backups (ADR 0007).                |
| Tonnage _(planned)_           | —                                        | Sum of the scores of the jokes a member received.                                                                                      |
| Tribunal _(planned)_          | —                                        | The author contests a bâton within 48 h; secret vote, quorum, no quorum = annulled.                                                    |
| Rewind                        | `rewind()`                               | Monthly (short) and yearly recap, slide by slide, computed from the log. Reveals averages (ADR 0004).                                  |
| Archétype                     | `Archetype`                              | Rewind persona: Fantôme, Sage silencieux, Récidiviste, Éclair de stand-up, Juge implacable, Honnêteté intellectuelle, Amateur éclairé. |
| Calendrier                    | `jokeCalendar()`                         | One square per day over a year, GitHub style, with the longest streak of consecutive days.                                             |
| Saison _(planned)_            | —                                        | A period with its own podium; the log is never reset.                                                                                  |
