# HABIT user guide

This guide describes what a participant, a confederate and a study operator see and do on the HABIT platform as it exists on the `finance` branch of the repository (and, with the differences noted at the end, on the `preview` branch). It describes behaviour that is in the code, not behaviour that was planned. Where a feature is present in the interface but does nothing, the guide says so. The companion documents are the [README](../README.md), the [Developer guide](Developer%20guide.md), the [Setup guide](Setup%20guide.md) and the [Known limitations](Known%20limitations.md).

## What the platform does

HABIT is a web application in which a person holds a timed, text-only conversation inside a chat room. The other members of the room may be real people, scripted language-model characters, or a mix. The member list labels machine members "(LLM)" in most rooms and people "Participant (Human)", so on this branch the participant can usually see which is which; the two-on-one room is the exception and labels its machine member as a human participant. The exit questionnaire asks whether the participant suspected machine involvement. Every message is stored, every room records who was in it, and the questionnaires before and after the session are stored alongside the transcript. There are three separately branded entry points, each with its own consent text and its own room type: the research debate platform, the Enron demonstration, and the Scotobot demonstration. A fourth entry point, the finance workstation, is a local prototype with no room and no stored data.

## The research platform

### Getting in

The landing page offers the research platform at `/signup`. The participant enters an email address and presses "Enter Platform". The server generates a six-digit code, emails it, and sends the participant to `/signup/verify`, where the code is entered. If the email service is not configured, the code is shown on the verify page as a fallback, but only after the participant presses resend; the first attempt shows nothing. Codes expire after ten minutes and can be resent from the verify page. After verification the participant reads and accepts the informed consent page, then fills in the short pre-session form, which on this branch asks only for a name to use during the session. The older, fuller intake (name, age, sex, education, occupation, followed by a five-item opinion questionnaire on vaccination, climate change, immigration, gun control and universal healthcare) is still present at `/signup/pre-survey` and `/signup/demographics`, but no page links to it, and the short form fills those fields with "not specified" and zeros.

The participant then lands on the room list at `/rooms`.

### The room list

The room list is a set of cards. Each card names a session type and leads to a chat page. The cards on the `finance` branch are:

| Card | What it is | Who else is in the room | Length |
|---|---|---|---|
| Participant vs LLM Debate | One participant against one language-model debater that holds a random position on a random topic. A sidebar shows the position the model was given when the room was created. | One language-model character | 15 minutes |
| Scotobot | A conversation with "Justice ROBert", a language-model character framed as a constitutional-law tutor. The card opens the chat directly, skipping the Scotobot consent and name pages. | One language-model character | Timed to a fixed clock, see Scotobot below |
| Enron Whaling Project | A conversation with "Enron AI Assistant", a language-model character backed by a retrieval service over Enron email. The card opens the chat directly, skipping the Enron consent and name pages. | One language-model character | 30 minutes |
| 1-on-1 Room | A debate on the topic the participant feels most strongly about, against one language-model character drawn from a cast of five. | One language-model character | 15 minutes |
| 2 Human Debate | A debate between two real people. The second person joins through the confederate link, below. | One real person | 15 minutes |
| 2-on-1 Room | Two participants against one language-model character. The room waits until the second person arrives. | One real person and one language-model character | 15 minutes |
| 2vs4 Room | Two participants against four language-model characters. The room waits for the second person. | One real person and four language-model characters | 30 minutes |
| Team vs Team | A red team and a blue team of four members each. Four real people are needed before the room starts; each team is then filled with language-model members. | Three real people and four language-model characters | 30 minutes |

Rooms that need more than one real person sit in a waiting state until enough people have chosen the same card. The page tells the participant it is waiting. There is no lobby, no scheduling and no way to invite a specific person; two people must pick the same card at about the same time.

### Inside a room

Every chat page has the same shape. A sidebar lists the members of the room by their session name, with people marked "Participant (Human)" and language-model members marked "(LLM)", except in the two-on-one room, where the machine member carries the confederate role and is labelled as a human participant. The two-person human room marks the confederate as a human participant, because that is what the confederate is. A countdown shows the time remaining and turns amber in the last five minutes and red in the last minute. Before the first message in the one-on-one room, a short onboarding sequence walks the participant through the screen ("Welcome to Your Research Session", "Meet Your Fellow Participants", "Message Input Area", "Session Controls", "You're All Set!"). A moderator message then opens the session, names the debate topic, states that the session lasts fifteen minutes and that the moderator will intervene if messages are harmful.

The participant types a message and presses send. The message appears at once. In the background the platform checks the message with an automatic moderation classifier. If the classifier judges the message unsafe, a moderator message appears after a couple of seconds asking to keep the discussion focused on the topic and respectful, and the language-model character does not respond to that message. Otherwise the character replies after a delay that depends on the length of the participant's message and of the reply, so that the character appears to read, think and type. In the one-on-one room this delay runs from two and a half to eighteen seconds. If the language-model service fails, the page inserts a short canned reply so the conversation does not stall.

In the Participant vs LLM Debate room, the sidebar shows the language-model debater's stance ("for" or "against") and an intensity from 0.1 to 1.0, drawn at random when the room was created. The page is built to show a history of stance changes under it, but the reply route this room uses never re-scores the stance, so the display does not change during a session. In development builds a test button next to the debater's name fakes a change for checking the display. The re-scoring that does run is in the 2vs4 room (and, oddly, the Scotobot room), where the chat route scores each machine reply and stores the result on the room membership row; neither of those pages displays it.

In the team room, the server shuffles the four people and the two ordinary machine members at random into two teams of three and adds one machine confederate to each, so a team may hold any mix of people and machines. The participant sees both rosters. After a message from one team, the opposing team's language-model members respond about seven times in ten, one or two of them at a time.

The participant can leave early with the exit button. Leaving writes a system line to the transcript and ends the room for everyone in it.

### The exit questionnaire

When the timer runs out or the participant leaves, a questionnaire appears. For the debate rooms it asks, on seven-point scales, how clear the responses were, how natural the conversation felt, how difficult it was to express views, how engaging the conversation was and how the participant rates the overall experience. It asks whether the participant suspected AI involvement (yes, no, unsure) and, if yes, what made them suspect it. It asks whether they would participate again (five options from "Definitely yes" to "Definitely not") and offers two free-text boxes, one for improvements and one for other comments. The session duration is shown and stored. Submitting returns the participant to the landing page.

## The confederate link

A confederate is a member of the research team who takes the "other person" seat in a two-person room while appearing to the participant as another participant. The confederate opens `/chat/1v1-human/confederate`. The page polls every three seconds for a waiting two-person room and joins the first one it finds. The confederate always appears under the name "Ben". The confederate's messages are not passed through the moderation check; only the participant's are. There is no login, no password and no role check on this page; anyone who knows the address can take the seat. The Participant vs LLM Debate card also joins as a confederate so that the stance sidebar is shown.

## The Enron demonstration

The Enron entry point at `/enron` is a separately branded flow built for a conference demonstration. It has its own consent page, then a name page that asks for a name and an optional email address, then opens a fresh room at once with the "Enron AI Assistant" character. The character answers questions about the Enron email corpus by calling a retrieval service hosted outside this repository. When the service returns source documents, the page lists them under the reply as "Source Documents". The session is thirty minutes. The exit questionnaire for this flow is shorter: a satisfaction rating, a free-text comment, an optional email, and two tick boxes offering information about the Cognitive Security Institute and its classes.

The `preview` branch adds a demo mode switch. When it is on, the middleware sends every visitor to the Enron flow and nothing else on the site is reachable.

## The Scotobot demonstration

The Scotobot entry point at `/scotobot` shows a data-use notice, asks for a name and an optional email, and opens a fresh room with "Justice ROBert". The server adds no thinking delay for this character, but the page itself waits two and a half seconds and then a typing delay of up to six seconds before showing the reply. The character is allowed longer answers than the debate characters. The timer on this page is not a per-session countdown: it counts down to 10:20 Pacific time on the current day and then runs a fifty-five-minute session from that fixed start, because the page was built for a single scheduled live event. Anyone opening the page before 10:20 sees a countdown to it; after a fifty-five-minute window has passed the page simply starts another fifty-five-minute window, so the clock is a fixed daily schedule rather than a per-session timer. The exit questionnaire is the short form described for Enron, and afterwards the participant lands on a "session concluded" page.

## The finance workstation

The `/finance` page is a local prototype of a trading-desk screen. On a fifteen-minute looping timer it injects three scripted text signals at 20, 45 and 80 seconds beside a static set of alerts, and an "Expert Assistant" panel answers questions by calling the chat route with a finance-workstation prompt. The richer cue channels (ticker, news, alerts, executive messages, market panel) are the design note's plan, not code. Nothing on this page is stored; there is no room, no transcript and no questionnaire. The design note for the next stage is in the repository at `docs/finance-workstation-milestone1.md`. The `preview` branch does not carry this page.

## What the operator gets out

There is no operator screen, dashboard or export button. The platform writes everything to the database and the operator reads it there. The data available per session is: the room row (type, status, topic, which characters were assigned), the room membership (each member's user id, display name and, where stance scoring ran, the machine member's stance record), every message with sender, role and timestamp, the intake form row, and the questionnaire row. The [Setup guide](Setup%20guide.md) gives the table layout and the joins that assemble a transcript with its questionnaires.

## Things a participant might expect that are not there

- No account. The email code is the whole sign-in and nothing checks it on the chat pages.
- No way to rejoin a room after closing the tab. A new visit creates a new identity.
- No randomisation of condition by the platform. The participant chooses the card.
- No mid-session opinion poll. A poll component exists and the one-on-one page imports it, but nothing shows it and the handler that would store its answer is commented out.
- No pause button for the participant. A pause-and-resume control exists as a component but is not placed on any page.
- No message editing or deletion.
