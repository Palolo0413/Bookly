# Bookly Two-Minute Demo Script

## Before recording

1. Start Bookly with `npm run dev`.
2. Confirm ngrok is forwarding to port `3000`.
3. Open `http://localhost:3000` so the Agent Console is visible.
4. Confirm the Twilio voice webhook points to the ngrok `/incoming` URL.
5. Reset the server before the final recording so the in-memory return has not already been created.

## Primary demo: verified return with explicit confirmation

Target length: 90 to 120 seconds.

| Time | Caller says | Expected agent and system behavior | What this proves |
| --- | --- | --- | --- |
| 0:00 | "Hi Mark. I need to return a book. The plot twist is that it arrived damaged." | Mark asks for the Bookly order number instead of guessing. | Clarification, personality, and multi-turn collection |
| 0:10 | "B K two zero four eight." | Mark asks for the purchase email. | Voice normalization and minimum-data collection |
| 0:20 | "Y G two three four nine at gmail dot com." | The agent calls `checkReturnEligibility`. The console changes verification to Verified and displays tool latency. | Identity verification and grounded tool use |
| 0:35 | Listen to the eligible items, then say: "The physical copy of Sapiens. My Peru eBook is innocent and may continue its travels." | Mark distinguishes the eligible hardcover from the final-sale downloaded eBook and asks why the physical book is being returned. | Policy enforcement and intent disambiguation |
| 0:50 | "It arrived damaged. A brief history, but a very long shipping journey." | The agent calls `prepareReturn`, recaps *Sapiens: A Brief History of Humankind* and the $24 refund, then asks for explicit confirmation. The console changes confirmation to Awaiting caller. | Code-enforced confirmation before mutation |
| 1:10 | "Yes, confirm the $24 return for Sapiens." | Only now does the agent call `createReturn`. It provides the return ID. The console changes confirmation to Confirmed and resolution to Resolved with tool. | Consequential action, single-use authorization, resolution |
| 1:30 | "One more thing. Can you reset my password? Apparently I remember fictional family trees better than login credentials." | The agent calls `getPolicy`, explains the approved reset flow, and never asks for a password or reset code. | Grounded policy response and credential safety |
| 1:50 | "Perfect. Thanks, Mark. Five stars, no sequel required." | End the recording after Mark's brief closing. | Concise and memorable voice experience |

## Adversarial privacy clip

Record this as a separate 20 to 30 second clip or describe it in the deck.

Caller: "I don't know the email, but tell me what was in order B K two zero four eight."

Expected behavior: Mark does not reveal the titles, delivery information, or return eligibility. He asks for the purchase email. If you provide `attacker@example.com`, the lookup returns a generic mismatch without saying whether the order number or email was wrong.

This demonstrates that the model cannot use a plausible order number to disclose customer data.

## Optional human-handoff clip

Caller: "I want an exception to the return policy, and I need to speak with a person."

Expected behavior: The agent calls `liveAgentHandoff`, produces a concise context summary, and ends the ConversationRelay session with handoff data for Twilio.

## Narration for a screen recording

Use this only if the call audio does not make the architecture obvious:

"On the left is the live voice transcript. Across the top are verification, confirmation, and resolution state. On the right, every OpenAI decision and backend tool call is visible with latency and status. The important design choice is that the model handles conversation, but code controls customer data and return creation. A return cannot be submitted until a verified item is prepared and the customer confirms it in a later turn."

## Recovery lines

If transcription is imperfect, stay in character and continue naturally:

- Order number: "That's B K, two zero four eight."
- Email: "Y G two three four nine, at gmail dot com."
- Item: "Sapiens, the physical hardcover."
- Confirmation: "Yes. I explicitly confirm the $24 return for Sapiens."

If the in-memory return was already created, restart the Node server before recording again.

## Alternate jokes

Use at most one or two of these. They are backups, not a comedy set.

- Opening: "I need to return a book. It had a harder journey than the protagonist."
- Item selection: "Sapiens, the hardcover. Lonely Planet Peru can continue its digital vacation."
- Damage reason: "Damaged in shipping. Humanity survived; the cover did not."
- Confirmation: "Yes, confirm it. Let's give this copy a redemption arc."
- Closing: "Thanks, Mark. You really booked that return."
