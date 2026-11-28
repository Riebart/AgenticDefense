# AgenticDefense

A little web game to try to communicate how the exchange rate on attack and defense is changing in 2026 as a result of AI. Attackers rapidly get more effective, and defense remains challenging and labour intensive.

This was built for a few reasons:

- Gemini 4 Neon and Carbon are brand new, and I'm was/am (depending on when you're reading this) to see how effective they are in the web interface. The vast majority of my AI usage is in the web interface, and I'm curious to see how far I can push it.
- Working in security in late 2026 sucks. The defense tooling isn't evolving nearly as rapidly as red-team tooling, and deploying it effectively in an enterprise is vastly harder, slower, and more nuanced. I wanted a way to be able to demonstrate and communicate this in an interactive way.

## Notes on development

- All development was done in [gemini.google.com](https://gemini.google.com) web chat, with Canvas enabled, using Gemini 4 Carbon and Neon.
- The initial prompt was pretty straight forward, and the initial version was damn near a one-shot. Not bad.
- Followup versions quickly blew out the context in a chat, and so a new chat was used for each new version. Starting with v3.x, the commits contain the prompt given to Neon in teh commit message.
  - Once the changes were made, I gave the same prompt to Carbon (as the size grew, I had to use Carbon Medium or Carbon Low):

  ```
  Look over the changes that Neon made, and confirm that not only did it implement the prompt correctly, but it did not introduce regressions or bugs.
  ```

And that's it!
