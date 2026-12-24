# Changelog

## Unreleased

### ⚠ BREAKING CHANGES

* **corpus:** rename the source dataset to `dataset/corpus.json` and consolidate each release into
  one `corpus.sqlite` database with book-filtered retrieval.

## [14.0.1](https://github.com/rasagyavatsal/HomeoRemedica-server/compare/v14.0.0...v14.0.1) (2026-12-24)


### Bug Fixes

* **auth:** persist free quotas by email hash, check revocation, and block anonymous writes ([ca4473c](https://github.com/rasagyavatsal/HomeoRemedica-server/commit/ca4473c725d9bfaa7406f6f3088e2a7299d6f8b2))


### Reverts

* restore HomeoRemedica branding, HomeoLM-1, Android support, and homeoremedica project ([e6aaba3](https://github.com/rasagyavatsal/HomeoRemedica-server/commit/e6aaba3b3049d8e4b141aea7298d34c032b638b9))

## [14.0.0](https://github.com/rasagyavatsal/homoeolm-server/compare/v13.2.0...v14.0.0) (2026-12-24)


### ⚠ BREAKING CHANGES

* rebrand to HomoeoLM and drop Android compatibility

### Features

* rebrand to HomoeoLM and drop Android compatibility ([c4e61c2](https://github.com/rasagyavatsal/homoeolm-server/commit/c4e61c2134d11c641ddc78f8af30e76ecd6a8a3a))

## [13.2.0](https://github.com/rasagyavatsal/homeoremedica-server/compare/v13.1.0...v13.2.0) (2026-12-22)


### Features

* require verified sign-in for warmup and send bearer token on health ping ([0213f46](https://github.com/rasagyavatsal/homeoremedica-server/commit/0213f46ce6c0413a233f76fe896f51c627286fbb))

## [13.1.0](https://github.com/rasagyavatsal/homeoremedica-server/compare/v13.0.2...v13.1.0) (2026-12-22)


### Features

* **auth:** require verified sign-in for chat whenever accounts are configured ([f9e748c](https://github.com/rasagyavatsal/homeoremedica-server/commit/f9e748c8ad3d2083dce64d814ea37505fef2356f))
* **billing:** add Dodo Payments subscriptions, webhooks, and quotas ([7bd5af4](https://github.com/rasagyavatsal/homeoremedica-server/commit/7bd5af4afc99f2dbea9aa06250a735acdf8126b8))


### Bug Fixes

* **accounts:** reject duplicate message ids and guard concurrent guest merges ([29d3445](https://github.com/rasagyavatsal/homeoremedica-server/commit/29d344507283a0d930a96e2df2b93ad8dda15edf))
* **billing:** close SSE abort quota bypass and harden webhook ownership ([dc769d7](https://github.com/rasagyavatsal/homeoremedica-server/commit/dc769d7ca868e31caeebd7d6370c3a1a13cbc406))
* **billing:** ignore webhooks for unrelated products ([ba6ca67](https://github.com/rasagyavatsal/homeoremedica-server/commit/ba6ca67b4763b9cfad9e7f3022af786e691cf7a5))

## [13.0.2](https://github.com/rasagyavatsal/homeoremedica-server/compare/v13.0.1...v13.0.2) (2026-12-21)


### Bug Fixes

* keep internal retrieval terms out of answers and progress labels ([e1b00c3](https://github.com/rasagyavatsal/homeoremedica-server/commit/e1b00c3df2f3ccf72e2a9f50e52bb7d4c2970cd4))

## [13.0.1](https://github.com/rasagyavatsal/homeoremedica-server/compare/v13.0.0...v13.0.1) (2026-12-21)


### Bug Fixes

* raise Memory Model health warmup timeout to 240s ([ed257b6](https://github.com/rasagyavatsal/homeoremedica-server/commit/ed257b6cf53b9e697706be5936b5e35476ab0de4))

## [13.0.0](https://github.com/rasagyavatsal/homeoremedica-server/compare/v12.1.0...v13.0.0) (2026-12-21)


### ⚠ BREAKING CHANGES

* replace Qdrant RAG pipeline with HomoeoLM-1 API

### Features

* add HomoeoLM-1 books, LLM client, and executive engine ([7a9432e](https://github.com/rasagyavatsal/homeoremedica-server/commit/7a9432e860c35e16a0e72f3612b2144722ca4d44))
* match HomoeoLM-1 CLI warmup, session state, usage, retries, and env parity ([857df7b](https://github.com/rasagyavatsal/homeoremedica-server/commit/857df7b645aaeba0f89c87937f3052a98bccf4c3))
* replace Qdrant RAG pipeline with HomoeoLM-1 API ([467ed45](https://github.com/rasagyavatsal/homeoremedica-server/commit/467ed45dd467974f9e44a02206c10472280fe484))


### Bug Fixes

* cap MEM batch size, reject empty answers, and skip caching blanks ([8f5f482](https://github.com/rasagyavatsal/homeoremedica-server/commit/8f5f4823817cae82c66c266dbece04f61ae3248c))
* delete chat feedback, reject blank titles, and return updatedAt ([24d7e0d](https://github.com/rasagyavatsal/homeoremedica-server/commit/24d7e0ddfb9d7a8a3d620834762d6646102c8a6a))
* harden HomoeoLM JSON parsing, compaction, and book matching ([9da0456](https://github.com/rasagyavatsal/homeoremedica-server/commit/9da0456f81adccf0d7c54948bcbe522a5aa47721))
* keep truncated answers within limits and preserve streamed synthesis ([067b0ee](https://github.com/rasagyavatsal/homeoremedica-server/commit/067b0eec2a69e8ee8a472dcf9c570377f0941856))
* omit round banners and dash clutter in synthesis prompt ([6d4c488](https://github.com/rasagyavatsal/homeoremedica-server/commit/6d4c488dbb1be407ffa75aca03ff4656634fcbcb))
* persist stopped status, check revocation, update saved messages, and harden history/remedies ([4f3fd63](https://github.com/rasagyavatsal/homeoremedica-server/commit/4f3fd63eac3b6049e3cdc4f71998d98e79ca5fcb))
* stop retrying 4xx errors, honor aborts, and scan JSON spans ([442d9aa](https://github.com/rasagyavatsal/homeoremedica-server/commit/442d9aa0856049a74b3c87a23b41c6fdb3cb5448))

## [12.1.0](https://github.com/rasagyavatsal/homeoremedica-server/compare/v12.0.2...v12.1.0) (2026-12-17)


### Features

* allow anonymous guest sessions to save chats, ratings, and merge on sign-in ([5c4d737](https://github.com/rasagyavatsal/homeoremedica-server/commit/5c4d73778751c93aadc0007968d8fc4d93bf9f26))

## [12.0.2](https://github.com/rasagyavatsal/homeoremedica-server/compare/v12.0.1...v12.0.2) (2026-12-16)


### Bug Fixes

* track ~liquid/d1-ultra-latest for decision model ([a4d2764](https://github.com/rasagyavatsal/homeoremedica-server/commit/a4d2764db4fcc7c398ffdc0c10e6a6912e252e8d))

## [12.0.1](https://github.com/rasagyavatsal/homeoremedica-server/compare/v12.0.0...v12.0.1) (2026-12-16)


### Bug Fixes

* switch decision model to liquid/d1.3-ultra on /api/v1/decisions ([f7f9f5f](https://github.com/rasagyavatsal/homeoremedica-server/commit/f7f9f5f492d00e4a520af853055c84308cf14113))

## [12.0.0](https://github.com/rasagyavatsal/homeoremedica-server/compare/v11.1.1...v12.0.0) (2026-11-27)


### ⚠ BREAKING CHANGES

* remove Clarke's clinical ranking
* POST /api/kind is removed, and POST /api/chat no longer accepts an offTopic field.
* POST /api/chat no longer accepts a symptoms field.
* POST /api/chat no longer accepts a diseases field.
* POST /api/symptoms and POST /api/diseases are removed.

### Features

* answer with OpenRouter models instead of Z.AI ([329d18b](https://github.com/rasagyavatsal/homeoremedica-server/commit/329d18b0b1be42964cb6563ee5c02a0783429b8c))
* ask d1.2 when d1.2-ultra is at capacity ([78d6ad1](https://github.com/rasagyavatsal/homeoremedica-server/commit/78d6ad11a494d4fbb2fc656961bf5b3d2bd96b92))
* drop repertory rubrics that state the opposite of their symptom ([b4c4938](https://github.com/rasagyavatsal/homeoremedica-server/commit/b4c4938d4c920353de1520eab020bb4f1136e4c6))
* give every book its own section in answers ([b825c49](https://github.com/rasagyavatsal/homeoremedica-server/commit/b825c490c4d557d7664ab81772afe8b19a022baa))
* leave Clarke's clinical ranking out of answers for now ([a5b914c](https://github.com/rasagyavatsal/homeoremedica-server/commit/a5b914cab0f9dc041556ae4b7b3439bd5b608ac1))
* raise the answer output token limit to 8192 ([18c89a6](https://github.com/rasagyavatsal/homeoremedica-server/commit/18c89a65b727836948f09c43eda77a238edd847c))
* raise the symptom limit from 15 to 100 ([1aeab7c](https://github.com/rasagyavatsal/homeoremedica-server/commit/1aeab7cff59209ea0e3c064093da75386284ef9a))
* read each message with the whole conversation before searching ([9bc330c](https://github.com/rasagyavatsal/homeoremedica-server/commit/9bc330cb1a4df58e092233bf3d71016a8251221a))
* remove diseases from the chat request ([a3394fe](https://github.com/rasagyavatsal/homeoremedica-server/commit/a3394feaf8cea92e560c39745e7f34e3c9779bec))
* remove symptoms from the chat request ([4d608eb](https://github.com/rasagyavatsal/homeoremedica-server/commit/4d608eb43690e6c9d7ef93403d883d7dc9fab69b))
* remove the symptoms and diseases endpoints ([c8ae086](https://github.com/rasagyavatsal/homeoremedica-server/commit/c8ae086e5bf706a331bd68ab71de9b20635d83c8))
* reply with the model to messages the books have nothing on ([2e2e707](https://github.com/rasagyavatsal/homeoremedica-server/commit/2e2e707ebaaef0eeee74a394379e043a2efaf7d1))
* sort each question once while answering it ([7e166fd](https://github.com/rasagyavatsal/homeoremedica-server/commit/7e166fd001eb77e28aad38cea3cf108d491528b7))
* sort questions into case, question or off-topic with d1.2-ultra ([3c378e9](https://github.com/rasagyavatsal/homeoremedica-server/commit/3c378e95a24c56e32eca1faf2aa708b542028a93))
* split cases into symptoms and sort questions without the chat model ([521d36c](https://github.com/rasagyavatsal/homeoremedica-server/commit/521d36c434858a4c083f8911189cd6b486b79c32))
* tell the Android app the oldest build the API serves ([d9a1fcf](https://github.com/rasagyavatsal/homeoremedica-server/commit/d9a1fcf0f9b1938c32506fd141ac1801ad1b1a12)), closes [#41](https://github.com/rasagyavatsal/homeoremedica-server/issues/41)


### Bug Fixes

* ask d1.2-ultra again when it is busy instead of d1.2 ([bd8e432](https://github.com/rasagyavatsal/homeoremedica-server/commit/bd8e432af7b9788f1c37e4c1fa1c107fd310601f))
* cancel the search when the user stops ([ae94486](https://github.com/rasagyavatsal/homeoremedica-server/commit/ae94486988adcf78ea9224b1474642d4b2212b36))
* fail the answer when compaction fails ([6129caa](https://github.com/rasagyavatsal/homeoremedica-server/commit/6129caa7b6c593f7fd8048847f6656a41bcae260))
* fail the answer when sorting or rewriting fails ([2a04360](https://github.com/rasagyavatsal/homeoremedica-server/commit/2a04360e2a00958ec89bcfe6f84ebf5ff079c5cb))
* fail the answer when the repertory or opposites check fails ([b27ca88](https://github.com/rasagyavatsal/homeoremedica-server/commit/b27ca8855031f0dc257d500bb46f8a5fa34512f2))
* ignore the symptoms and diseases older Android builds send ([df22221](https://github.com/rasagyavatsal/homeoremedica-server/commit/df2222186cb8f4b622ec125443309376e497d611)), closes [#38](https://github.com/rasagyavatsal/homeoremedica-server/issues/38)
* let a long answer stream past 60 seconds ([1832bda](https://github.com/rasagyavatsal/homeoremedica-server/commit/1832bda4376fda371dc656bbf73d48a9247ae0e0))
* say what to do when an answer fails ([fccf307](https://github.com/rasagyavatsal/homeoremedica-server/commit/fccf30750dd139604b2404f807c8e379e9a607c4))
* show the sort where each message starts ([57cfca9](https://github.com/rasagyavatsal/homeoremedica-server/commit/57cfca9d450b46cbbd5cf2c271eca5f6f8bb026b))
* stop answers naming a front-runner or noting missing citations ([230cfbf](https://github.com/rasagyavatsal/homeoremedica-server/commit/230cfbf6ed902b017e2af6f9e11b36e4ca9e6469))


### Performance Improvements

* give up on sorting a question after 3 seconds ([11f8e89](https://github.com/rasagyavatsal/homeoremedica-server/commit/11f8e898b89d87b413b406a1bf48b45d46359870)), closes [#39](https://github.com/rasagyavatsal/homeoremedica-server/issues/39)


### Code Refactoring

* remove Clarke's clinical ranking ([0ed37e7](https://github.com/rasagyavatsal/homeoremedica-server/commit/0ed37e7e05eff9c3f9dcc77bfe4509042c84299a))

## [11.1.1](https://github.com/rasagyavatsal/homeoremedica-server/compare/v11.1.0...v11.1.1) (2026-11-23)


### Bug Fixes

* name remedies tied at the repertory cut-off instead of dropping them ([ee4175b](https://github.com/rasagyavatsal/homeoremedica-server/commit/ee4175bb968e37d06044e254546e77bb4925d028))
* name remedies tied at the repertory cut-off instead of dropping them ([514128b](https://github.com/rasagyavatsal/homeoremedica-server/commit/514128bdb1f0d59db4fd47d31328bfb23fa567ea))

## [11.1.0](https://github.com/rasagyavatsal/homeoremedica-server/compare/v11.0.1...v11.1.0) (2026-11-23)


### Features

* answer off-topic questions without searching the books ([8939816](https://github.com/rasagyavatsal/homeoremedica-server/commit/89398162fbbe4e036484a4197a37e8a991416005)), closes [#21](https://github.com/rasagyavatsal/homeoremedica-server/issues/21)


### Bug Fixes

* ask the extraction model to reply None when there is nothing to extract ([179b689](https://github.com/rasagyavatsal/homeoremedica-server/commit/179b6892934fe3e80f04f97fb98026b054751369)), closes [#25](https://github.com/rasagyavatsal/homeoremedica-server/issues/25) [#20](https://github.com/rasagyavatsal/homeoremedica-server/issues/20)
* keep the answer model from naming its internal material ([606929f](https://github.com/rasagyavatsal/homeoremedica-server/commit/606929f5d60e4580097faf99ec5a265760439d05))
* word the no-answer reply without the corpus ([b6daa1b](https://github.com/rasagyavatsal/homeoremedica-server/commit/b6daa1b4fdd54ccb374fd48dbd3df856901a84d3))

## [11.0.1](https://github.com/rasagyavatsal/homeoremedica-server/compare/v11.0.0...v11.0.1) (2026-11-22)


### Bug Fixes

* answer practitioners and keep the book passages the books' own ([991d3c5](https://github.com/rasagyavatsal/homeoremedica-server/commit/991d3c5bd1113f92872852a402b276c28f878720))
* stop telling practitioners to send urgent cases for medical help ([a107a3d](https://github.com/rasagyavatsal/homeoremedica-server/commit/a107a3d7a98a00bc6c3832d70b03ffb31e81b1b9))
* stop weighing the rankings into the book passages ([a04e2ba](https://github.com/rasagyavatsal/homeoremedica-server/commit/a04e2ba643a9cd2aad27ce42d439cc1f9361c9b2))
* tell the answer model its users are practitioners ([f712c10](https://github.com/rasagyavatsal/homeoremedica-server/commit/f712c10577ce80c3b5b63d0a27e46ce84e7cddda))

## [11.0.0](https://github.com/rasagyavatsal/homeoremedica-server/compare/v10.7.0...v11.0.0) (2026-11-20)


### ⚠ BREAKING CHANGES

* the server serves only /api; requests outside it return 404.

### Features

* serve only the API ([220ca1b](https://github.com/rasagyavatsal/homeoremedica-server/commit/220ca1b660787cccbbd00c9d9b37edab175fa333))

## [10.7.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v10.6.0...v10.7.0) (2026-11-18)


### Features

* serve the web app from Firebase Hosting with a dev deploy ([e11be47](https://github.com/rasagyavatsal/homeoremedica-app/commit/e11be47a9c3e28f91153f1e36ce604c93c146b41))
* **server:** allow the web app's origins through CORS ([97a1b04](https://github.com/rasagyavatsal/homeoremedica-app/commit/97a1b04081d26330c2ea57eff795eca2190a29c5))
* **web:** call the API at a build-time origin ([7ed481e](https://github.com/rasagyavatsal/homeoremedica-app/commit/7ed481e1ee83e091a56a2799583592ffe37d4617))

## [10.6.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v10.5.0...v10.6.0) (2026-11-15)


### Features

* greet an empty chat for the time of day, written out like the name ([b7d85e4](https://github.com/rasagyavatsal/homeoremedica-app/commit/b7d85e478e1d3aab79c238aee23c59fd78f51261))
* remove the drifting glows behind the greeting ([9e98c04](https://github.com/rasagyavatsal/homeoremedica-app/commit/9e98c04c17bea0275a1ee1de9bc425f8b06bcfa7))
* set the greeting in Instrument Serif and write it out one line at a time ([f0a2885](https://github.com/rasagyavatsal/homeoremedica-app/commit/f0a288581149d4f3f1fdffc698574064a67b658e))
* **web:** drop the underline from the name ([5153bd3](https://github.com/rasagyavatsal/homeoremedica-app/commit/5153bd3a3f8ea17a9a21684b5c9812607f23ae9e))
* **web:** remove the logo and the drop animations, leaving the name ([2bae0b6](https://github.com/rasagyavatsal/homeoremedica-app/commit/2bae0b6bad691dcaa7dc6f9ce02cc7a50be949a0))
* **web:** set the name in Instrument Serif and write it out with a pen stroke ([7a83b0a](https://github.com/rasagyavatsal/homeoremedica-app/commit/7a83b0a4c9f6970e0fdf0ccbf7ba4cfea685934c))
* **web:** use an open materia medica with a pressed flower as the logo ([4d3e4d5](https://github.com/rasagyavatsal/homeoremedica-app/commit/4d3e4d5aac08eb281144b9edfeca7018653a88c8))
* **web:** use the wordmark's italic H as the favicon ([dc13e44](https://github.com/rasagyavatsal/homeoremedica-app/commit/dc13e44bc1caa5a3cd2742c5911df9f6070bafe7))
* write out the name and a time-of-day greeting in Instrument Serif ([feb92e4](https://github.com/rasagyavatsal/homeoremedica-app/commit/feb92e49938cf9f244791a5b2ea474b2c0695879))

## [10.5.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v10.4.0...v10.5.0) (2026-11-14)


### Features

* **web:** animate the drop logo and tidy the chat screens ([2128887](https://github.com/rasagyavatsal/homeoremedica-app/commit/2128887e2671625ed2faee664770ae1994bb1e5e))
* **web:** change the hero text to 'AI for homeopathy' ([a0a5a24](https://github.com/rasagyavatsal/homeoremedica-app/commit/a0a5a24ca555458265581b3ab15f0a2e2658293a))
* **web:** fold long questions to six lines ([f485b57](https://github.com/rasagyavatsal/homeoremedica-app/commit/f485b579abbb1b0d2c64e4407a28027b67815393))
* **web:** give legal pages a back arrow by their title and drop the footer links ([d2c2bad](https://github.com/rasagyavatsal/homeoremedica-app/commit/d2c2badd19a547f044b05822769bb593685c3f1f))
* **web:** show references as one row that opens their list ([00b3d69](https://github.com/rasagyavatsal/homeoremedica-app/commit/00b3d69ef1e58b33f6cce01de272b959c42e0780))
* **web:** show the drop filling up above the new chat tagline ([269f76a](https://github.com/rasagyavatsal/homeoremedica-app/commit/269f76a06b8fbebb60db182cc9e8040b0110abef))
* **web:** start a new chat from the logo in the sidebar ([fd22719](https://github.com/rasagyavatsal/homeoremedica-app/commit/fd2271982a10a9c0723ebe527f1252c069436e25))
* **web:** tap the drop four times, as in succussion, while an answer loads ([2d51b72](https://github.com/rasagyavatsal/homeoremedica-app/commit/2d51b724876c7ddf9984c7d6de7b7e00cf8de7a7))


### Bug Fixes

* **web:** fold each chat's questions afresh when switching chats ([646cb02](https://github.com/rasagyavatsal/homeoremedica-app/commit/646cb0283abc8b7da9b94d963ff546e984904a58))
* **web:** keep focus in step when the panel switches between references and a passage ([a85b97c](https://github.com/rasagyavatsal/homeoremedica-app/commit/a85b97c96bb5199895969f460cfb5d1ae5584bd4))

## [10.4.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v10.3.0...v10.4.0) (2026-11-13)


### Features

* **android:** bring a phone's sign-in down to the thumb, with filled fields and stacked links ([4cb8f14](https://github.com/rasagyavatsal/HomeoRemedica/commit/4cb8f14bead3e67aa308aedba32707fdb5fb4cc9))
* **android:** enlarge the phone's controls and shorten the message box's hint ([25d08ef](https://github.com/rasagyavatsal/HomeoRemedica/commit/25d08effc38ee889d885dd41005b0df2592a55c5))
* **android:** fill the phone drawer's new chat button and drop its rules ([3588b71](https://github.com/rasagyavatsal/HomeoRemedica/commit/3588b71ec3b22c6725be3e1432e011695d3e515e))
* **android:** give the phone's chat a quiet top bar, a filled question and a pill message box ([1deb24f](https://github.com/rasagyavatsal/HomeoRemedica/commit/1deb24f1ea797a364cb65eb6b5c4d486654cba6d))
* **android:** let the user check a case's symptoms and diseases before it is answered ([2a30ca3](https://github.com/rasagyavatsal/HomeoRemedica/commit/2a30ca3a53bfb9f61b7f355410f3494861f8af96))
* **android:** make the phone's buttons filled pills ([f5e3d0d](https://github.com/rasagyavatsal/HomeoRemedica/commit/f5e3d0db1a585026bdfda9703a372d576a47c39a))
* **android:** name the terms and privacy pages in the phone's top bar ([bc10c2a](https://github.com/rasagyavatsal/HomeoRemedica/commit/bc10c2ac8ada4f27095d80fea394d97f43a8b2ae))
* **android:** open the chat list across a phone's whole screen, with a button to close it ([dc5e49b](https://github.com/rasagyavatsal/HomeoRemedica/commit/dc5e49b206cfa1fcef119bd9419aef314d55e8ca))
* **android:** open the phone's empty chat by the message box with questions to ask ([d175c2f](https://github.com/rasagyavatsal/HomeoRemedica/commit/d175c2ffc914f154ed250a38f74f5fd61108c9a2))
* **android:** put a phone's search atop the chat list and its new chat button by the account ([417106b](https://github.com/rasagyavatsal/HomeoRemedica/commit/417106b0b8379ff82269d8ed8d6bea7bc9b73c22))
* **android:** put an answer's actions under it and list its references in full on phones ([c1bb4d3](https://github.com/rasagyavatsal/HomeoRemedica/commit/c1bb4d3d661a2cacbdba4235d7060355f305670d))
* **android:** review a case in a sheet on phones, with rows that add as they are typed ([19748a5](https://github.com/rasagyavatsal/HomeoRemedica/commit/19748a5a2459bbbf4d00dd6c0784172d1c6937f0))
* let the user check a case's diseases before it is answered ([7f10d4d](https://github.com/rasagyavatsal/HomeoRemedica/commit/7f10d4d653bc82c9b624b1ff60c3e8f2f819815c))
* review a case's diseases too, and give the Android app a phone layout ([f98a5ef](https://github.com/rasagyavatsal/HomeoRemedica/commit/f98a5ef8154ee7b7d25f364db19b5a5bc2959a0c))
* **server:** ask for symptoms and diseases in one plain sentence ([da478da](https://github.com/rasagyavatsal/HomeoRemedica/commit/da478da06fa4d1de87a3ea1a6451690a17b03c03))
* **server:** search the books by what the user confirmed in place of the question ([eef1211](https://github.com/rasagyavatsal/HomeoRemedica/commit/eef1211491820f4931dc1a85ccc423faaebd86ca))


### Bug Fixes

* **android:** keep a half-typed symptom or disease when the phone rotates ([3985a3b](https://github.com/rasagyavatsal/HomeoRemedica/commit/3985a3bc702f94c04c18243475b52e8c63a233fc))
* **android:** keep the welcome glow inside its bounds on phones ([144ad1d](https://github.com/rasagyavatsal/HomeoRemedica/commit/144ad1db995899511af618f25c547fcd9d7bd110))
* **server:** answer by the diseases a user confirmed ([efb8abb](https://github.com/rasagyavatsal/HomeoRemedica/commit/efb8abb8abcc6851dd8808b5403230a130e922a3))
* **server:** ask for symptoms and diseases one per line, with nothing else ([53199fb](https://github.com/rasagyavatsal/HomeoRemedica/commit/53199fb4c907d6e98632ec8b9848da99cb3b03d0))
* **server:** don't answer for diseases a user removed from a case ([a1f77ce](https://github.com/rasagyavatsal/HomeoRemedica/commit/a1f77ce7e6db5c8942d8e2392f1cd948faa97c5e))

## [10.3.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v10.2.0...v10.3.0) (2026-11-12)


### Features

* review a case's symptoms before it is answered ([#87](https://github.com/rasagyavatsal/HomeoRemedica/issues/87)) ([14e87e0](https://github.com/rasagyavatsal/HomeoRemedica/commit/14e87e05eaf527db29b8c5aae3cb2c3c8b436b92))

## [10.2.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v10.1.0...v10.2.0) (2026-11-10)


### Features

* **server:** compact long chats inside /api/chat ([#83](https://github.com/rasagyavatsal/HomeoRemedica/issues/83)) ([baf6d69](https://github.com/rasagyavatsal/HomeoRemedica/commit/baf6d69f1ac495498edac949817e5bbb726d4c5e))

## [10.1.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v10.0.0...v10.1.0) (2026-11-10)


### Features

* **server:** answer from the five best passages instead of eight ([baf26bd](https://github.com/rasagyavatsal/HomeoRemedica/commit/baf26bd3449d3a800c69e474b791432dd8dcadfc))
* **server:** name each ranking's first three remedies and cite the rubrics ([2d5092b](https://github.com/rasagyavatsal/HomeoRemedica/commit/2d5092bc07aa9dd5869090874d44b058a56aa550))
* **server:** search without a ranking that does not tell remedies apart ([ae81012](https://github.com/rasagyavatsal/HomeoRemedica/commit/ae81012429e13a9c4f4abcb95cbc3b22153cb23f))

## [10.0.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v9.6.0...v10.0.0) (2026-11-10)


### ⚠ BREAKING CHANGES

* **evals:** remove the promptfoo evals

### Features

* **server:** embed several queries in one request ([80987ea](https://github.com/rasagyavatsal/HomeoRemedica/commit/80987ea14ac3e74ddff3a5bc6fff3ba6ba30e6cd))
* **server:** keep a narrowed search's remedies in the order given ([fa38923](https://github.com/rasagyavatsal/HomeoRemedica/commit/fa3892391f30473d6016f7faaa71fb165da10ca5))
* **server:** list every matching remedy for a described case ([23cd843](https://github.com/rasagyavatsal/HomeoRemedica/commit/23cd843bac3776ec7dbb83e6eaed6f45d564af85))
* **server:** narrow a described case's search to the remedies Kent's Repertory lists ([a1bacc7](https://github.com/rasagyavatsal/HomeoRemedica/commit/a1bacc779019a99729773287d3424bc2fe711d25))
* **server:** repertorise against Boericke's Repertory alongside Kent's ([49eea28](https://github.com/rasagyavatsal/HomeoRemedica/commit/49eea28dac3b2f4af25d872a8c053d20cb5c6a18))
* **server:** search only the given remedies' passages ([a04d7b2](https://github.com/rasagyavatsal/HomeoRemedica/commit/a04d7b266f3377883aa36bc5ada4a76c9086532f))
* **server:** weigh Clarke's remedies for the diseases a case names ([b98c32f](https://github.com/rasagyavatsal/HomeoRemedica/commit/b98c32f61817d8182399b10f9e43189746c0e94e))
* **server:** weigh Kent's and Boericke's Repertories with the books' support ([a4bfc56](https://github.com/rasagyavatsal/HomeoRemedica/commit/a4bfc563a8be7a66d0507bd9eebd96e6c8d719e7))


### Tests

* **evals:** remove the promptfoo evals ([db28f67](https://github.com/rasagyavatsal/HomeoRemedica/commit/db28f675e71920d2cb91254d5a4b933ebd481467))

## [9.6.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v9.5.0...v9.6.0) (2026-11-06)


### Features

* **web:** show the app version in the account menu ([2ed896c](https://github.com/rasagyavatsal/HomeoRemedica/commit/2ed896c757fefb2d65ee49501dfeaaac04e41a40))


### Bug Fixes

* **web:** keep the notice toast above the composer ([8e72969](https://github.com/rasagyavatsal/HomeoRemedica/commit/8e7296960dec73affbb96ecc9a5ff6986221a794))

## [9.5.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v9.4.0...v9.5.0) (2026-11-04)


### Features

* **server:** compact a chat's context into a summary ([c3ef360](https://github.com/rasagyavatsal/HomeoRemedica/commit/c3ef360faec7ce3113a1a2cf5efecbe3d58abe26))
* **web:** add a privacy policy and terms of use ([764be0f](https://github.com/rasagyavatsal/HomeoRemedica/commit/764be0fc63e62652599df46a072d8cbfa4e9c46f))
* **web:** compact long chats automatically and hide the context meter ([ac2a213](https://github.com/rasagyavatsal/HomeoRemedica/commit/ac2a213afc98019797e42fdc02d9b33252986422))
* **web:** lay out references as a grid on phones ([4daee9b](https://github.com/rasagyavatsal/HomeoRemedica/commit/4daee9b357280041653a0ded23dad146a988407a))
* **web:** remove the disclaimer under the composer ([5275895](https://github.com/rasagyavatsal/HomeoRemedica/commit/5275895918bb6330090a986bd3aa4383d7baa668))
* **web:** restyle the legal page navigation to match the app ([3436b3f](https://github.com/rasagyavatsal/HomeoRemedica/commit/3436b3f0ac3f00a30d40e06f4cbbbeefce5a550b))
* **web:** say why to sign in from the guest menu ([8829c89](https://github.com/rasagyavatsal/HomeoRemedica/commit/8829c89a5bb90ab7823822d582ac0518c9a0da31))
* **web:** show a guest profile and move legal links into the account menu ([0b5dd7a](https://github.com/rasagyavatsal/HomeoRemedica/commit/0b5dd7aed2f1a5dc74fc9b3e9237af411f83a036))
* **web:** show a practitioners-only notice on first visit ([048b33d](https://github.com/rasagyavatsal/HomeoRemedica/commit/048b33d9ecf4fc044084831c6ddeb4c909a068b6))
* **web:** show how full the context is and compact it ([746eaff](https://github.com/rasagyavatsal/HomeoRemedica/commit/746eaff53f10461f526594641eaef1f4218400d1))
* **web:** show only the context percentage ([8b76181](https://github.com/rasagyavatsal/HomeoRemedica/commit/8b76181c4c18e52dc069b9c1be165e4883b2d946))


### Bug Fixes

* **web:** focus the intended control when a dialog opens ([a4ef1fb](https://github.com/rasagyavatsal/HomeoRemedica/commit/a4ef1fb352eb94705ee0ba8e08384b5515a8d438))


### Performance Improvements

* **server:** cache built web assets for a year ([bfb911a](https://github.com/rasagyavatsal/HomeoRemedica/commit/bfb911af7ffefb46498b6cc73557803c96115e57))
* **web:** load the Markdown renderer after the first screen ([6eb8b7c](https://github.com/rasagyavatsal/HomeoRemedica/commit/6eb8b7c3c210ac4872cb66a8663e81aabdd562e1))

## [9.4.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v9.3.0...v9.4.0) (2026-11-03)


### Features

* **retrieval:** rank remedies by support across books for symptom questions ([5164e6b](https://github.com/rasagyavatsal/HomeoRemedica/commit/5164e6bdab58ae1e3669250f491510151d7c6eee))
* **server:** keep reasons and a comment with each answer's feedback ([3c9401a](https://github.com/rasagyavatsal/HomeoRemedica/commit/3c9401a9ed101ed709df714cfa8726585bb13d2c))
* **server:** save ratings of answers and their sources ([13baac2](https://github.com/rasagyavatsal/HomeoRemedica/commit/13baac2c098933c3b17dd566c9f8870aa406d28c))
* **web:** ask for a comment and reasons after an answer is rated ([9970527](https://github.com/rasagyavatsal/HomeoRemedica/commit/99705273c698b33cb0e9afb55cfad442b6032576))
* **web:** colour "Homeo" in the brand name with the accent green ([ed6f972](https://github.com/rasagyavatsal/HomeoRemedica/commit/ed6f97205b4d6a2f9a654ba8de5fad5e50e9c3fb))
* **web:** connect to the Firebase Auth emulator when the server names one ([fd84dbd](https://github.com/rasagyavatsal/HomeoRemedica/commit/fd84dbd54956bf11c0273f95d7c548c0506dc7e3))
* **web:** drift ambient glows behind the welcome tagline ([01cc4a3](https://github.com/rasagyavatsal/HomeoRemedica/commit/01cc4a3066806cf434a597934065ffddd5152b83))
* **web:** rate answers and passages with animated thumbs ([4bed5f1](https://github.com/rasagyavatsal/HomeoRemedica/commit/4bed5f150dae222f835969bce2410aaf6bfd1225))


### Bug Fixes

* show saved ratings when a chat is opened again ([03cd5aa](https://github.com/rasagyavatsal/HomeoRemedica/commit/03cd5aa709172019a999b8d60f5668c96670ac65))
* **web:** keep the open chat when the app learns who is signed in ([86721fc](https://github.com/rasagyavatsal/HomeoRemedica/commit/86721fcb349c749150ae182d561d337b587159ca))
* **web:** move pre-verification chats into the account after verifying ([3989a24](https://github.com/rasagyavatsal/HomeoRemedica/commit/3989a245a897f4ceaf21bb2512f96a6ac9bcf878)), closes [#54](https://github.com/rasagyavatsal/HomeoRemedica/issues/54)
* **web:** save chats answered before the chat library loads ([12cd4ae](https://github.com/rasagyavatsal/HomeoRemedica/commit/12cd4ae1f7a3007118e28ebf5c94bb6fc0691814))

## [9.3.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v9.2.0...v9.3.0) (2026-11-02)


### Features

* **web:** move sign out and account deletion into an account menu ([67f96c5](https://github.com/rasagyavatsal/HomeoRemedica/commit/67f96c5b441af063548ab1f459e91d0d69d5f964))
* **web:** replace example questions with a centred tagline ([7359987](https://github.com/rasagyavatsal/HomeoRemedica/commit/7359987dd7e395379391a47b2421c521e02082e7))
* **web:** show answer references as a grid of cards ([8c15c85](https://github.com/rasagyavatsal/HomeoRemedica/commit/8c15c85203a398daeb3e6a0d8d185de197b1c9e3))
* **web:** stagger the tagline in and bring the composer in after it ([da978ec](https://github.com/rasagyavatsal/HomeoRemedica/commit/da978ec17466322efc5969f55562e15f9b0da562))


### Bug Fixes

* **deploy:** cap Cloud Run at one instance ([d1530f8](https://github.com/rasagyavatsal/HomeoRemedica/commit/d1530f8c89fc96e7d40da94506e13169c85214c8))
* **deps:** patch grpc-js, glob and minimatch advisories ([fc5626d](https://github.com/rasagyavatsal/HomeoRemedica/commit/fc5626dd27519279442ae76767f15a7f7b2701be))
* require a verified email and limit messages saved per account ([85244f0](https://github.com/rasagyavatsal/HomeoRemedica/commit/85244f0c5c66742dd4edfbfc2a7d7cfadcddc828))
* **server:** limit IPv6 clients by /64 and cap daily chat questions ([6801304](https://github.com/rasagyavatsal/HomeoRemedica/commit/680130454471b27103d5722b17de4f6db25e5d42))
* **web:** close the chat drawer on the exit curve ([338df48](https://github.com/rasagyavatsal/HomeoRemedica/commit/338df48ba881f9627c37b731bba9fb1e89a4dba2))
* **web:** match the delete-chat confirmation to the chat row height ([f4187aa](https://github.com/rasagyavatsal/HomeoRemedica/commit/f4187aaa4374228aa054e160413abd2849f6b897))
* **web:** restore the gap between dialog titles and content ([eb6b9d7](https://github.com/rasagyavatsal/HomeoRemedica/commit/eb6b9d7b68b655a527285332b71a77691f906829))
* **web:** show a hover colour on account menu items in dark mode ([771398f](https://github.com/rasagyavatsal/HomeoRemedica/commit/771398f44f1bd73ee066aaa848f7df7ffdcf5ac3))
* **web:** show a hover colour on outline buttons in dark mode ([71bc4d1](https://github.com/rasagyavatsal/HomeoRemedica/commit/71bc4d14c8624ab986ad02417ed0f1543b5f1281))
* **web:** show a hover colour on quiet dialog buttons in dark mode ([38c0532](https://github.com/rasagyavatsal/HomeoRemedica/commit/38c0532d2cc4df7f7f9b6416ffcfc4f1407285ab))
* **web:** time the composer reveal from the tagline's word count ([5f3bec3](https://github.com/rasagyavatsal/HomeoRemedica/commit/5f3bec3e637d2310ff654204ed8dfc06f9146e41))

## [9.2.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v9.1.0...v9.2.0) (2026-11-02)


### Features

* add accounts and save chats to Firestore ([c72d70e](https://github.com/rasagyavatsal/HomeoRemedica/commit/c72d70ebc2521105a210abc1faf4a2d40c3d90c1))
* **web:** add a system, light and dark theme toggle ([d5465c6](https://github.com/rasagyavatsal/HomeoRemedica/commit/d5465c6bc7fc0e778ef22b207022ecc819168ec6))
* **web:** add subtle motion to the chat ([b0fc54c](https://github.com/rasagyavatsal/HomeoRemedica/commit/b0fc54cff2baee141b2b558931e3d1fdcac8b4a0))
* **web:** drop the new chat button from the top bar ([e89b0d2](https://github.com/rasagyavatsal/HomeoRemedica/commit/e89b0d2c8a6e26a79185c7c85007d350c69889a7))
* **web:** list references under each answer ([b8fe050](https://github.com/rasagyavatsal/HomeoRemedica/commit/b8fe0501fe768580e3b1eac7d9f5796cde799efe))
* **web:** replace the leaf logo with the potency drop ([fd84c96](https://github.com/rasagyavatsal/HomeoRemedica/commit/fd84c961cbc77a06eea34511054a8e430fa5fc91))
* **web:** rewrite the chat interface from scratch ([f8896b5](https://github.com/rasagyavatsal/HomeoRemedica/commit/f8896b5331ab01173b6599c6974dabc17dee61c8))
* **web:** save chats in this browser and list them in a sidebar ([3c84326](https://github.com/rasagyavatsal/HomeoRemedica/commit/3c84326ae7e6add80721cb3df3c7d3b086150d11))
* **web:** set questions, answers and references apart in the chat ([db3fd2c](https://github.com/rasagyavatsal/HomeoRemedica/commit/db3fd2c6107791179c1da0c1de186f5e06ec7134))
* **web:** show only example questions in an empty chat ([02a3d49](https://github.com/rasagyavatsal/HomeoRemedica/commit/02a3d496626b2d52172937df7eb4afabb494022b))
* **web:** show only the clicked passage in the sources panel ([02827d7](https://github.com/rasagyavatsal/HomeoRemedica/commit/02827d7e4be9f6f291fa3cd529bec202d85082ee))
* **web:** sign in and keep chats in the account ([826442f](https://github.com/rasagyavatsal/HomeoRemedica/commit/826442f3cc9fe5e4e732f894359732eb8eda419e))


### Bug Fixes

* **web:** ignore skipped theme crossfades ([b82c045](https://github.com/rasagyavatsal/HomeoRemedica/commit/b82c045d4eaf7d95abdb51a4ed93fc497d658afa))
* **web:** keep citation buttons mounted across renders ([f91da5b](https://github.com/rasagyavatsal/HomeoRemedica/commit/f91da5b24c86ffaf32cd90ab9a79f0b872d63d9c))
* **web:** keep focus in the chats drawer on slow devices ([c9a5fa1](https://github.com/rasagyavatsal/HomeoRemedica/commit/c9a5fa12c0d41854f7693a0689559c1d6eb75449))
* **web:** keep the sources panel beside the chat ([edb7f75](https://github.com/rasagyavatsal/HomeoRemedica/commit/edb7f75f2d3990bcc1b3f8982321d4c061191305))

## [9.1.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v9.0.0...v9.1.0) (2026-11-02)


### Features

* **web:** save chats in local storage and list them in a sidebar ([58eaf2b](https://github.com/rasagyavatsal/HomeoRemedica/commit/58eaf2b3ea47dc00690752c1593113287013f034))

## [9.0.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v8.1.0...v9.0.0) (2026-10-31)


### ⚠ BREAKING CHANGES

* book IDs in /api/books and citations are now the Qdrant collection names (for example kent_lectures instead of kent), and the RAG_QDRANT_COLLECTION setting is removed.

### Features

* search the per-book Qdrant collections ([e612ea2](https://github.com/rasagyavatsal/HomeoRemedica/commit/e612ea2e1ce6238b48938823df52746e140ee716))

## [8.1.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v8.0.0...v8.1.0) (2026-10-22)


### Features

* **server:** rate-limit chat requests per client ([fdcebf1](https://github.com/rasagyavatsal/HomeoRemedica/commit/fdcebf125f663116335901e561e9a3735664f29c))
* **server:** report chat sources and answer text as they become available ([df414ae](https://github.com/rasagyavatsal/HomeoRemedica/commit/df414ae41fe14acc0405e708b58dbd0260d3d570))
* **server:** skip answer generation when retrieval finds no sources ([de5b9b2](https://github.com/rasagyavatsal/HomeoRemedica/commit/de5b9b22e4c8d7c0da746032114019c6cf266f2d))
* **server:** stream answers from Z.AI ([93d6310](https://github.com/rasagyavatsal/HomeoRemedica/commit/93d6310a58f5f7938f99808befc5408253a2612b))
* **server:** stream chat responses as server-sent events ([8f7ce46](https://github.com/rasagyavatsal/HomeoRemedica/commit/8f7ce462fbbc482dd08de7340d6daf1b2275fdb1))
* **web:** keep the conversation across page reloads ([6c3d460](https://github.com/rasagyavatsal/HomeoRemedica/commit/6c3d4601b3241fa7c7fa138c7f2781d8115e4dea))
* **web:** list cited sources first and mark the rest as not cited ([53f2740](https://github.com/rasagyavatsal/HomeoRemedica/commit/53f274089073ee0799846ceaf342a24de56d3bfe))
* **web:** show answers as they stream ([7960c0e](https://github.com/rasagyavatsal/HomeoRemedica/commit/7960c0e09f24383cf6131fe62dca4df9c843e006))


### Bug Fixes

* **server:** remove stray whitespace from the system instruction ([f934658](https://github.com/rasagyavatsal/HomeoRemedica/commit/f9346587e12df61089778286add460e25a0b1309))
* **server:** search on recent questions instead of whole turns ([1870bbc](https://github.com/rasagyavatsal/HomeoRemedica/commit/1870bbc8482d86a2b3bd1faa3b43c52c28c049f7))
* **server:** stop sizing the answer prompt from the embedding model's limit ([236802d](https://github.com/rasagyavatsal/HomeoRemedica/commit/236802dd8bf6ff88901d5e8277b0625bb18f4254))
* show the safety notice once in the footer instead of in every answer ([60810f1](https://github.com/rasagyavatsal/HomeoRemedica/commit/60810f12cac24306f614d1f7a97bbfb5b52955ed))


### Performance Improvements

* **server:** lower answer reasoning effort from max to high ([3653202](https://github.com/rasagyavatsal/HomeoRemedica/commit/36532020e967bc65804ba4e88506c92d3f911319))
* **server:** reject oversized citations before generating an answer ([14bf093](https://github.com/rasagyavatsal/HomeoRemedica/commit/14bf093b405ac7c7d35bccc698b41e1eb3875a5d))

## [8.0.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v7.1.0...v8.0.0) (2026-10-19)


### ⚠ BREAKING CHANGES

* POST /api/chat no longer accepts bookIds; requests that include it are rejected with 422.

### Features

* remove book filtering ([20922e7](https://github.com/rasagyavatsal/HomeoRemedica/commit/20922e75f0f55af5323cd1f69c376c6a2332c14e))

## [7.1.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v7.0.0...v7.1.0) (2026-10-19)


### Features

* **web:** redesign chat interface with inline citations and dark mode ([e6b1b56](https://github.com/rasagyavatsal/HomeoRemedica/commit/e6b1b5629004958927098ef1883141c0b05281c1))
* **web:** show app version in place of model and corpus details ([be3c86c](https://github.com/rasagyavatsal/HomeoRemedica/commit/be3c86c13260cf089695830925c832542e8ad5b1))

## [7.0.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v6.0.0...v7.0.0) (2026-10-19)


### ⚠ BREAKING CHANGES

* the Makefile and the separate web/ package are removed; use npm ci, npm run dev, npm run build, npm start and npm run check.
* the Python package, uv tooling and the /docs API documentation are removed; run the API with npm start.
* the corpus CLI and the corpus package are removed.
* the web app reads QDRANT_URL, QDRANT_API_KEY and RAG_QDRANT_COLLECTION instead of RAG_CORPUS_DIR, and book IDs are now allen, boericke, clarke and kent.
* the `chat`, `eval-chat`, and `evaluation` commands and the `experimental` package are removed.
* dataset/ is no longer included; builds require a local checkout of the private dataset repository.
* **web:** Rename the chat and eval_chat Python packages to production and experimental. Existing CLI command names are unchanged.
* **eval-chat:** eval-chat --config now accepts an evaluation TOML file with a [chat] section.
* **chat:** The eval package has moved to eval_chat, and chat.chat types and service have moved to shared.
* **cli:** homeoremedica-corpus and homeoremedica-evaluation are no longer installed; use corpus and evaluation.
* **cli:** The homeoremedica-chat command is replaced by chat.
* **cli:** homeoremedica-web and the HTTP chat endpoints are removed; use homeoremedica-chat instead.
* **web:** The server no longer serves a browser client at /.

### Features

* **chat:** add separate evaluation chat CLI ([#39](https://github.com/rasagyavatsal/HomeoRemedica/issues/39)) ([93fae7b](https://github.com/rasagyavatsal/HomeoRemedica/commit/93fae7b76cbdf7e6b499ae432696a2760de2b5ad))
* **cli:** replace HTTP server with local chat CLI ([#35](https://github.com/rasagyavatsal/HomeoRemedica/issues/35)) ([d50e9e2](https://github.com/rasagyavatsal/HomeoRemedica/commit/d50e9e24dbbe8ddd22fec7c31f00ecd649f33014))
* **cli:** replace prefixed commands with corpus and evaluation ([#38](https://github.com/rasagyavatsal/HomeoRemedica/issues/38)) ([8e6a007](https://github.com/rasagyavatsal/HomeoRemedica/commit/8e6a00733a1fd8f9f3e80a41ba6b3fe02a9497fd))
* **cli:** shorten chat command to chat ([#36](https://github.com/rasagyavatsal/HomeoRemedica/issues/36)) ([34a766e](https://github.com/rasagyavatsal/HomeoRemedica/commit/34a766e5834ac7df509cd16ae55d5dd713136d76))
* search the Qdrant collection from the web app ([a69fbca](https://github.com/rasagyavatsal/HomeoRemedica/commit/a69fbca5104c70b892e0e274fa9dc140798d9e77))
* **web:** add production chat web app ([#42](https://github.com/rasagyavatsal/HomeoRemedica/issues/42)) ([cb6e1e4](https://github.com/rasagyavatsal/HomeoRemedica/commit/cb6e1e4964f9708b0da13b8f942c309f3d8992b2))


### Miscellaneous Chores

* stop distributing the source dataset ([#44](https://github.com/rasagyavatsal/HomeoRemedica/issues/44)) ([b52491b](https://github.com/rasagyavatsal/HomeoRemedica/commit/b52491bcf12b1e52afbc238ee45c6cf5d176c425))


### Code Refactoring

* **eval-chat:** move chat settings into evaluation config ([#40](https://github.com/rasagyavatsal/HomeoRemedica/issues/40)) ([f01047b](https://github.com/rasagyavatsal/HomeoRemedica/commit/f01047b4b1f8b7d60bb8afeff7a891980f165004))
* merge the server and frontend into one package ([1fbe485](https://github.com/rasagyavatsal/HomeoRemedica/commit/1fbe4852d697c847d11a2cc302ac18412f7f82d9))
* reduce repository to the web app ([9408f20](https://github.com/rasagyavatsal/HomeoRemedica/commit/9408f20ff75fbbb9a124283e92aa81f84b432dfc))
* remove the SQLite corpus tooling ([e6d910f](https://github.com/rasagyavatsal/HomeoRemedica/commit/e6d910fdc553160fc200abc6f0689057c02adbd4))
* rewrite the API server in TypeScript ([a233461](https://github.com/rasagyavatsal/HomeoRemedica/commit/a23346188fdb40bee094108e69a9fab4cccdabb9))
* **web:** remove browser frontend and static serving ([#34](https://github.com/rasagyavatsal/HomeoRemedica/issues/34)) ([8b0d2ef](https://github.com/rasagyavatsal/HomeoRemedica/commit/8b0d2ef4b2af56569c2209f96400ea5cf59b499f))

## [6.0.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v5.0.0...v6.0.0) (2026-09-12)


### ⚠ BREAKING CHANGES

* **corpus:** corpus configs now use corpus_dataset and release manifests use schema 3 with artifact schema 2 and one corpus.sqlite.

### Features

* **corpus:** consolidate releases into one SQLite database ([#26](https://github.com/rasagyavatsal/HomeoRemedica/issues/26)) ([483df9e](https://github.com/rasagyavatsal/HomeoRemedica/commit/483df9e2efc61ecd9e45c4411bcebac397440ff2))


### Bug Fixes

* **chat:** handle backend failures safely ([#29](https://github.com/rasagyavatsal/HomeoRemedica/issues/29)) ([4a692e3](https://github.com/rasagyavatsal/HomeoRemedica/commit/4a692e3917e18041b3eeb41467913ee5dcfb0bb3))
* **chat:** handle response token exhaustion ([#30](https://github.com/rasagyavatsal/HomeoRemedica/issues/30)) ([e156329](https://github.com/rasagyavatsal/HomeoRemedica/commit/e15632908160dba7d3df94f01da736c9d5257cd7))


### Documentation

* simplify README and correct setup instructions ([#31](https://github.com/rasagyavatsal/HomeoRemedica/issues/31)) ([c61be1d](https://github.com/rasagyavatsal/HomeoRemedica/commit/c61be1d3ceb7b156c6ed8c61a7c02243781c367f))

## [5.0.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v4.0.0...v5.0.0) (2026-09-11)


### ⚠ BREAKING CHANGES

* **benchmarks:** benchmark artifacts now live under benchmarks/queries and benchmarks/results, and evaluation results use queryVersion/querySha256 instead of datasetVersion/datasetSha256.

### Features

* **corpus:** migrate releases to local SQLite artifacts ([#25](https://github.com/rasagyavatsal/HomeoRemedica/issues/25)) ([b084c60](https://github.com/rasagyavatsal/HomeoRemedica/commit/b084c60ff72d804c71835c1b5586846a5ce22ff1))
* **rag:** switch answer generation to Z.AI GLM-5.3 Flash ([#24](https://github.com/rasagyavatsal/HomeoRemedica/issues/24)) ([0094d27](https://github.com/rasagyavatsal/HomeoRemedica/commit/0094d272ccf8a51cc378a6f9dbbbc4967414c670))
* **web:** add React chat client and Python API ([#23](https://github.com/rasagyavatsal/HomeoRemedica/issues/23)) ([93e57fd](https://github.com/rasagyavatsal/HomeoRemedica/commit/93e57fdc0db52a13725b55ab490b06d7d35191cf))


### Code Refactoring

* **benchmarks:** separate queries from results ([#21](https://github.com/rasagyavatsal/HomeoRemedica/issues/21)) ([03d1ac2](https://github.com/rasagyavatsal/HomeoRemedica/commit/03d1ac2bd1c73cfb7b78cdb1cc70a6eb6746f262))

## [4.0.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v3.0.0...v4.0.0) (2026-09-11)


### ⚠ BREAKING CHANGES

* **packages:** rename packages to chat corpus and eval ([#19](https://github.com/rasagyavatsal/HomeoRemedica/issues/19))
* **evaluation:** use homeoremedica-evaluation instead of the homeoremedica-corpus evaluate subcommand; new corpus releases use manifest schema 2 without evaluation metadata.

### Code Refactoring

* **evaluation:** isolate experiments from chat releases ([#17](https://github.com/rasagyavatsal/HomeoRemedica/issues/17)) ([b231ded](https://github.com/rasagyavatsal/HomeoRemedica/commit/b231ded0d9dc074e5988b3b55540a77028960ff4))
* **packages:** rename packages to chat corpus and eval ([#19](https://github.com/rasagyavatsal/HomeoRemedica/issues/19)) ([b8237d7](https://github.com/rasagyavatsal/HomeoRemedica/commit/b8237d74a5a8b9c4c10225632af0145b6823862d))

## [3.0.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v2.3.0...v3.0.0) (2026-09-07)


### ⚠ BREAKING CHANGES

* **evaluation:** corpus chunking now emits one chunk per passage, and evaluation datasets may define grouped symptom queries.
* **evaluation:** corpus.toml no longer accepts processed_directory and the pipeline no longer reads dataset/processed/*.json; configure combined_dataset instead.
* **embeddings:** evaluate and build no longer accept --project or --location and authenticate with OPENROUTER_API_KEY instead of Vertex AI. corpus.toml requires native_dimensions, pins the new model, raises model_input_limit to 32768, evaluates [768, 1536, 3072, 4096] dimensions, and points evaluation at the v3 dataset. Dimension caps in the manifest and evaluation contracts rise from 3072 to 4096, and the chat client rejects corpora built with a different embedding model.

### Features

* **embeddings:** migrate embeddings from Vertex Gemini to OpenRouter Qwen3 ([#11](https://github.com/rasagyavatsal/HomeoRemedica/issues/11)) ([8fe7fea](https://github.com/rasagyavatsal/HomeoRemedica/commit/8fe7fea4a3958100098d5865a5bb56be01150f0e))
* **evaluation:** depth-8 intent-aware metric suite on the combined corpus ([#13](https://github.com/rasagyavatsal/HomeoRemedica/issues/13)) ([99e853f](https://github.com/rasagyavatsal/HomeoRemedica/commit/99e853f7d10b37544db3552f57835f75331c90af))
* **evaluation:** switch corpus defaults to v9 symptom retrieval ([#15](https://github.com/rasagyavatsal/HomeoRemedica/issues/15)) ([c0e2190](https://github.com/rasagyavatsal/HomeoRemedica/commit/c0e2190f95d5580c6d7f66703ef9cc7715ad12bc))

## [2.3.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v2.2.0...v2.3.0) (2026-09-05)


### Features

* **dataset:** add combined corpus file ([#8](https://github.com/rasagyavatsal/HomeoRemedica/issues/8)) ([37ba8d6](https://github.com/rasagyavatsal/HomeoRemedica/commit/37ba8d6da43f430168747b58ff5535718b89411f))
* **evaluation:** add v3 clinical case queries ([#10](https://github.com/rasagyavatsal/HomeoRemedica/issues/10)) ([07f4082](https://github.com/rasagyavatsal/HomeoRemedica/commit/07f4082a38822a7595f530e6416a95e9db785ec8))

## [2.2.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v2.1.1...v2.2.0) (2026-09-04)


### Features

* publish source dataset under CC BY 4.0 ([#5](https://github.com/rasagyavatsal/HomeoRemedica/issues/5)) ([aa14cc3](https://github.com/rasagyavatsal/HomeoRemedica/commit/aa14cc34bbb15d53e3f4e2e17c1e66110059bc2f))

## [2.1.1](https://github.com/rasagyavatsal/homeoremedica-app/compare/v2.1.0...v2.1.1) (2026-09-04)


### Documentation

* remove retired repository references ([#3](https://github.com/rasagyavatsal/HomeoRemedica/issues/3)) ([749aa19](https://github.com/rasagyavatsal/HomeoRemedica/commit/749aa19c2a2318e04b5542ff4ce9fcd318e8a21f))

## [2.1.0](https://github.com/rasagyavatsal/homeoremedica-app/compare/v2.0.0...v2.1.0) (2026-09-04)


### Features

* publish complete codebase without corpus data ([#1](https://github.com/rasagyavatsal/HomeoRemedica/issues/1)) ([7a3afe6](https://github.com/rasagyavatsal/HomeoRemedica/commit/7a3afe68c1f1c36600272628bbd1862f9e4ff6e9))

## [2.0.0](https://github.com/rasagyavatsal/HomeoRemedica/compare/homeoremedica-web-v6.1.2...web-v2.0.0) (2026-08-31)


### ⚠ BREAKING CHANGES

* migrate project to terminal-only chat ([#139](https://github.com/rasagyavatsal/HomeoRemedica/issues/139))
* **chat:** the /find-remedy page and web saved-case management are removed; /chat replaces the finder workflow.
* **books:** use canonical book identifiers

### Features

* add animated hero audience heading ([d74c0fa](https://github.com/rasagyavatsal/HomeoRemedica/commit/d74c0fa1e356456b9bb0877f4058d7b28e6cf69f))
* add Firestore-backed chat history sidebar ([add9f64](https://github.com/rasagyavatsal/HomeoRemedica/commit/add9f644c96a014ce67c559dd557ba6a6911b6a2))
* add Firestore-backed chat history sidebar ([1994499](https://github.com/rasagyavatsal/HomeoRemedica/commit/19944999545eab9b03627d252237e7f15c16586d))
* add password reset link and enable Firebase auth providers ([b42adf2](https://github.com/rasagyavatsal/HomeoRemedica/commit/b42adf289606072ae703d9b9a1cab68aae311e1b))
* add shared backdrop and close control to symptom search ([5780a83](https://github.com/rasagyavatsal/HomeoRemedica/commit/5780a83cf10e9e613456163f69868eacedca9581))
* add sticky contained header ([5fde2ef](https://github.com/rasagyavatsal/HomeoRemedica/commit/5fde2ef54fbafced7b66b4db210b4123ae1a9d0e))
* adopt highly curved, pill-first radius system ([f3cdd00](https://github.com/rasagyavatsal/HomeoRemedica/commit/f3cdd007469209e5a5aea1c03a04706dbf6e800f))
* adopt highly curved, pill-first radius system ([e886672](https://github.com/rasagyavatsal/HomeoRemedica/commit/e886672a529995f4108656863a2a81f3ff7dcccd))
* animate remedy finder hero preview ([1b6d1d1](https://github.com/rasagyavatsal/HomeoRemedica/commit/1b6d1d1e3a1903cd3c4a985c739b65522464b8e4))
* animate saved cases preview ([b35860e](https://github.com/rasagyavatsal/HomeoRemedica/commit/b35860e73982ef34445f0c683e95b0987a4f1aee))
* **auth:** replace settings page with change-password dialog ([b101d3a](https://github.com/rasagyavatsal/HomeoRemedica/commit/b101d3a22eb37fb93bdec8f32d2b6b72bd4ec199))
* **auth:** replace settings page with change-password dialog ([9ca06d8](https://github.com/rasagyavatsal/HomeoRemedica/commit/9ca06d883966dc3c4b74710399c12453d014e427))
* **books:** use canonical book identifiers ([4f53ce4](https://github.com/rasagyavatsal/HomeoRemedica/commit/4f53ce4ec9f3afd060071a364511d107fdf21f07))
* **branding:** adopt theme-aware logo assets ([4f62767](https://github.com/rasagyavatsal/HomeoRemedica/commit/4f62767d2e9eb84d9c408d3a9ca86768a038be7e))
* **branding:** adopt theme-aware logo assets ([f0fd5fb](https://github.com/rasagyavatsal/HomeoRemedica/commit/f0fd5fbe4f38f9836056f34618c73afa192474bf))
* **cases:** notify users about retired saved cases ([1d3ea23](https://github.com/rasagyavatsal/HomeoRemedica/commit/1d3ea235ba22d5a908b48127f98c97f70da263ca))
* **chat:** clean citations, bold starred text, and keep Show more in-bubble ([8cee626](https://github.com/rasagyavatsal/HomeoRemedica/commit/8cee62646c9a3875b393e1327644244f75e5db7f))
* **chat:** collapse long messages, fix rename dialog, and tidy the thread ([9a972ba](https://github.com/rasagyavatsal/HomeoRemedica/commit/9a972bab6dc31bd6b957da183e142450ccc4321e))
* **chat:** collapse long user messages behind a Show more toggle ([007813d](https://github.com/rasagyavatsal/HomeoRemedica/commit/007813df1614bf01868d0aa4333f10218b014fa8))
* **chat:** replace remedy finder with grounded chat ([c84d2ae](https://github.com/rasagyavatsal/HomeoRemedica/commit/c84d2ae3b866a429b670cb6477f20d7616b248b9))
* consolidate remedies repository into HomeoRemedica ([#141](https://github.com/rasagyavatsal/HomeoRemedica/issues/141)) ([b0f32ea](https://github.com/rasagyavatsal/HomeoRemedica/commit/b0f32ea89bb6d746da96841727b4a9ad6d56fd70))
* **deploy:** secure production App Hosting rollouts ([213090b](https://github.com/rasagyavatsal/HomeoRemedica/commit/213090b75358174e253a78eb974e79ed19c3da79))
* **deploy:** secure production App Hosting rollouts ([8dbb65c](https://github.com/rasagyavatsal/HomeoRemedica/commit/8dbb65c76264bea7415ec2716a2d56748dd94aa4))
* **home:** add how it works section ([ba81150](https://github.com/rasagyavatsal/HomeoRemedica/commit/ba81150b6df301648765c7e02924f663bb957456))
* **home:** add how it works section ([43835bd](https://github.com/rasagyavatsal/HomeoRemedica/commit/43835bd1cfb1cd980cc4335e65d2d8959760dfd2))
* **home:** expand books, cases, and search guidance ([3c56ac8](https://github.com/rasagyavatsal/HomeoRemedica/commit/3c56ac82a19165a7a34584d1ec2c4aab6654c9d6))
* **home:** expand books, cases, and search guidance ([ba9fa3e](https://github.com/rasagyavatsal/HomeoRemedica/commit/ba9fa3e89596ae3560aebd1fdb9287872f89d300))
* **home:** replace landing page with single hero ([57c03a4](https://github.com/rasagyavatsal/HomeoRemedica/commit/57c03a4a8c237e837122afcf1b4b463be7ae040c))
* **home:** replace landing page with single hero ([c7861e2](https://github.com/rasagyavatsal/HomeoRemedica/commit/c7861e297c128691e0707bd97d48bc7d8a4a7979))
* improve authentication and responsive previews ([0caacff](https://github.com/rasagyavatsal/HomeoRemedica/commit/0caacff36c8fd320908af228c1234d4f708ce211))
* **legal:** add terms and update privacy policy ([98d2cab](https://github.com/rasagyavatsal/HomeoRemedica/commit/98d2cab8741fa9b26b2a732720c9980dff8d7065))
* **legal:** add terms and update privacy policy ([d79f310](https://github.com/rasagyavatsal/HomeoRemedica/commit/d79f31010835e05cb2cb75757f783f0b987fbaad))
* migrate project to terminal-only chat ([#139](https://github.com/rasagyavatsal/HomeoRemedica/issues/139)) ([a3745d0](https://github.com/rasagyavatsal/HomeoRemedica/commit/a3745d06ab8baf8a2323e508db3c832ee1f20d3a))
* mobile chat layout, side-drawer history, and per-chat options ([ecfdfef](https://github.com/rasagyavatsal/HomeoRemedica/commit/ecfdfef24b65c2f205a160a1acb1579ad415aa02))
* move chat page chrome into full-bleed sidebar layout ([36ed12f](https://github.com/rasagyavatsal/HomeoRemedica/commit/36ed12f9f33cf893995b23220a4232bebc78206e))
* move chat page chrome into full-bleed sidebar layout ([1269e96](https://github.com/rasagyavatsal/HomeoRemedica/commit/1269e96ce077f903d818b1ef87524fe1e3ccb751))
* **payments:** add Dodo Payments top-up and metered chat credits ([f647ac1](https://github.com/rasagyavatsal/HomeoRemedica/commit/f647ac1753d42d84b402fe18e4a4be17c6dc59aa))
* **payments:** add Dodo Payments top-up and metered chat credits ([b0c42a7](https://github.com/rasagyavatsal/HomeoRemedica/commit/b0c42a7cccba581de122d2d9aef6df956ea91602))
* polish chat mobile layout, sidebar sheet, and chat options ([2f08333](https://github.com/rasagyavatsal/HomeoRemedica/commit/2f08333b61b38aee5dafe69213dbe77d4eb3af82))
* **rag:** add Cloud Run deployment ([7774574](https://github.com/rasagyavatsal/HomeoRemedica/commit/7774574e0daffbad1b7350d82613365940bcd018))
* **rag:** add Cloud Run deployment ([056cea2](https://github.com/rasagyavatsal/HomeoRemedica/commit/056cea2952ef0d5aa7ec0036a99d6d664d866e05))
* **rag:** add grounded chat backend ([c0ced4d](https://github.com/rasagyavatsal/HomeoRemedica/commit/c0ced4d36c1a7a8c7b96ae146b56ff1d83a521e8))
* **rag:** add grounded chat backend ([1704210](https://github.com/rasagyavatsal/HomeoRemedica/commit/170421008b3871a30c1ff930c6d06f4aa02f0b31))
* render contact popup as dropdown with email and copy icon only ([27f0837](https://github.com/rasagyavatsal/HomeoRemedica/commit/27f08378e22cf9d6e1edec88545085a2f4a2a130))
* replace contact page with contact dialog modal ([80d64c7](https://github.com/rasagyavatsal/HomeoRemedica/commit/80d64c7620f45fc72e68677b09d8e4789078d83a))
* replace contact page with dropdown contact popup ([9a53fbe](https://github.com/rasagyavatsal/HomeoRemedica/commit/9a53fbe66401b39907312c5826cf37d68cf7e034))
* rewrite site UI and remedy finder experience ([c2cb461](https://github.com/rasagyavatsal/HomeoRemedica/commit/c2cb46102db82211a0f67b3e57e3c1a94b82764b))
* simplify home page and explain saved cases ([7caf393](https://github.com/rasagyavatsal/HomeoRemedica/commit/7caf393fd2aebdb49a34a344e77e8f2ac3c98645))
* simplify home page and explain saved cases ([cf42cba](https://github.com/rasagyavatsal/HomeoRemedica/commit/cf42cba3cc346419de83580545cd708b63b2a8c2))


### Bug Fixes

* align case action buttons to the right ([96bda79](https://github.com/rasagyavatsal/HomeoRemedica/commit/96bda79d25207d1d73727ab38f7bef0ca01c9aeb))
* align hero preview with remedy finder ([20b8b9f](https://github.com/rasagyavatsal/HomeoRemedica/commit/20b8b9f561e015cc7d2244c69ad256cc9b97e946))
* **auth:** keep local Google sign-in on popup flow ([01a2800](https://github.com/rasagyavatsal/HomeoRemedica/commit/01a28003eb363d9cb5b10f5bd89907b1b99378ef))
* **auth:** keep only the account email separator in account menu ([232adad](https://github.com/rasagyavatsal/HomeoRemedica/commit/232adad3b2595a869e406c2bc8a46e4c5c4b0bb3))
* **auth:** make Google redirect sign-in reliable on App Hosting ([0c4ff9b](https://github.com/rasagyavatsal/HomeoRemedica/commit/0c4ff9b9ab4f91400355a86096f0560fc33a06eb))
* **auth:** proxy redirect helper on app origin ([a2c04a5](https://github.com/rasagyavatsal/HomeoRemedica/commit/a2c04a526e82fdef406da26e37d236e907753975))
* **auth:** require backend session before sign-in ([4057e96](https://github.com/rasagyavatsal/HomeoRemedica/commit/4057e967f2b07a9b0a104fe56471cb62fada4dc5))
* **auth:** support Google sign-in in local development ([d9b53f0](https://github.com/rasagyavatsal/HomeoRemedica/commit/d9b53f0f2e9f44b5f70754f0fb49c992bb027116))
* **auth:** use local storage persistence for redirects ([f28a479](https://github.com/rasagyavatsal/HomeoRemedica/commit/f28a47996e8a241743cbcbdae3d59f23e7a0d0e1))
* **auth:** use redirect sign-in with local persistence ([bd5b183](https://github.com/rasagyavatsal/HomeoRemedica/commit/bd5b1830e7ea8b5fc16c8c5fe7668d650a260098))
* **auth:** use session persistence for deployment test ([90f3f06](https://github.com/rasagyavatsal/HomeoRemedica/commit/90f3f0637b2a25ca34d4c54f27660fbf46b6c86e))
* auto-match remedies when symptoms change ([2d6e0e2](https://github.com/rasagyavatsal/HomeoRemedica/commit/2d6e0e20bb323ca1195a6dfb9686005b1c4069f1))
* **branding:** address review feedback ([6c065ab](https://github.com/rasagyavatsal/HomeoRemedica/commit/6c065ab73ec6813140add74259f0df3d08171f8e))
* **branding:** balance header lockup ([8ae3f0b](https://github.com/rasagyavatsal/HomeoRemedica/commit/8ae3f0b9c2a12089096192958fba365d56b24456))
* center saved cases finder link ([e5309cd](https://github.com/rasagyavatsal/HomeoRemedica/commit/e5309cd41d1925660b157fac9904c5871020fdc9))
* **chat:** bold single-star emphasis and strip orphan asterisks from answers ([ce5ba22](https://github.com/rasagyavatsal/HomeoRemedica/commit/ce5ba220c4d41f53e52b01098b60da227e580b58))
* **chat:** bound chat history list query to satisfy Firestore rules ([90cf4e9](https://github.com/rasagyavatsal/HomeoRemedica/commit/90cf4e90599c3c42a433df974c3b7a5c53ddd850))
* **chat:** keep rename dialog on-screen at short viewport heights ([2426d9b](https://github.com/rasagyavatsal/HomeoRemedica/commit/2426d9b634b93ae0086144f3e3a81d0b3af3deb5))
* **ci:** pin release-please action to commit ([2209564](https://github.com/rasagyavatsal/HomeoRemedica/commit/22095642ec2344d67c08bfc4cfd88509bc123a2b))
* **ci:** pin release-please action to commit ([3b40402](https://github.com/rasagyavatsal/HomeoRemedica/commit/3b40402afd1c44de5f8af09077e95dd27d42b5d0))
* **ci:** restore release please automation ([#142](https://github.com/rasagyavatsal/HomeoRemedica/issues/142)) ([054c62b](https://github.com/rasagyavatsal/HomeoRemedica/commit/054c62bede8dd63a342eb5d0ad2a1a1e1e782e24))
* clear stale search status when search is invalidated ([b3e3603](https://github.com/rasagyavatsal/HomeoRemedica/commit/b3e36039fb54a83dcbb1407f7c21858571e09fb1))
* contain preview overlay backdrop inside workspace ([d19e0f9](https://github.com/rasagyavatsal/HomeoRemedica/commit/d19e0f9dfbcb24ad3f3d4baef62bf9cbc9d1fe0d))
* **deploy:** configure Dodo payment secrets ([19fc285](https://github.com/rasagyavatsal/HomeoRemedica/commit/19fc2852793e395cbf3d58858c50b611a8824dc7))
* **deploy:** configure Dodo payment secrets ([1afc40f](https://github.com/rasagyavatsal/HomeoRemedica/commit/1afc40fb14d8e33a432311ba4219cd964bad05d8))
* **deps:** migrate Firebase Admin to the v14 modular API ([a905595](https://github.com/rasagyavatsal/HomeoRemedica/commit/a905595892586c6d68470384c09ee8f1a505d69d))
* **home:** address how it works review feedback ([52b7231](https://github.com/rasagyavatsal/HomeoRemedica/commit/52b7231cff87d6858103d68a14a7e09fc9c44594))
* **home:** clarify hero subcopy ([5cd5235](https://github.com/rasagyavatsal/HomeoRemedica/commit/5cd5235364fa0aa79635de2a5a425ab95fddfe62))
* **home:** clarify hero subcopy ([0a9f870](https://github.com/rasagyavatsal/HomeoRemedica/commit/0a9f8703494c09066ce422c7c0b784d266f1700d))
* **home:** clarify section guidance ([6ab0f13](https://github.com/rasagyavatsal/HomeoRemedica/commit/6ab0f13749b9050e76ed6450c160eee3831291cc))
* **home:** clarify section guidance ([fbf717f](https://github.com/rasagyavatsal/HomeoRemedica/commit/fbf717f53b2d0a0dbff78608f79afca5851ab296))
* **home:** condense and rebalance the chat preview ([e5e8119](https://github.com/rasagyavatsal/HomeoRemedica/commit/e5e81194dc65824459c1480dbd6d42539048775e))
* **home:** make the chat preview mirror the real chat thread ([c9e4fb7](https://github.com/rasagyavatsal/HomeoRemedica/commit/c9e4fb79cd8ee8de650a5c683c3a00195e2b9a7f))
* **home:** make the chat preview mirror the real chat thread ([6be0e07](https://github.com/rasagyavatsal/HomeoRemedica/commit/6be0e07be1a68e546268753b5d0a80bf0b4e4825))
* **home:** preview a real case-and-answer exchange ([8b215b7](https://github.com/rasagyavatsal/HomeoRemedica/commit/8b215b707fa43e064650c6e98b740322ca159e14))
* **home:** push the footer below the first screen ([2727158](https://github.com/rasagyavatsal/HomeoRemedica/commit/27271585ae68afe266397ee5b7ce6e3b3cdec994))
* **home:** remove saved cases subcopy ([d9967ea](https://github.com/rasagyavatsal/HomeoRemedica/commit/d9967ea999b0b082cf38e280af740a75a6049b1c))
* **home:** remove saved cases subcopy ([3d76f52](https://github.com/rasagyavatsal/HomeoRemedica/commit/3d76f5259c520f0f9690c8bb294af9683fd8904b))
* **home:** simplify hero supporting content ([eed2901](https://github.com/rasagyavatsal/HomeoRemedica/commit/eed29010c78ecd87d9fa27fd9a8eeda83e1dd1c5))
* **home:** tighten the preview to a short answer excerpt ([bec9fda](https://github.com/rasagyavatsal/HomeoRemedica/commit/bec9fdac6a67ab0d8389ddf2e1465e270c0c3cac))
* **home:** update hero heading spelling ([dfdf950](https://github.com/rasagyavatsal/HomeoRemedica/commit/dfdf9508afeeb20d47374a1b4d682ceda565167b))
* **home:** update hero heading spelling ([0bdc020](https://github.com/rasagyavatsal/HomeoRemedica/commit/0bdc02004b0954a2a5b8a5bf605aca5209bbf218))
* make hero preview responsive ([722236a](https://github.com/rasagyavatsal/HomeoRemedica/commit/722236ab2796674411412425b1fbde9a4e3b2c5a))
* **payments:** align production chat price with local ([936980c](https://github.com/rasagyavatsal/HomeoRemedica/commit/936980ce584e221558a5e92e9ecbd85e451bc227))
* **payments:** align production chat price with local ([518b3a6](https://github.com/rasagyavatsal/HomeoRemedica/commit/518b3a66207e0b8f9ae3f468785cb14a8f48d9ff))
* **payments:** stop crediting non-USD webhook amounts as USD cents ([6473ded](https://github.com/rasagyavatsal/HomeoRemedica/commit/6473deda1d53b4b43ecb5d22582232fc41315918))
* **payments:** use public origin for checkout returns ([992105e](https://github.com/rasagyavatsal/HomeoRemedica/commit/992105e33b50933c04bd9e63302e1983ea630cde))
* **payments:** use public origin for checkout returns ([0ce94a2](https://github.com/rasagyavatsal/HomeoRemedica/commit/0ce94a26c52f35e204caa8d450199c9f527b3e2a))
* polish chat composer, bubbles, and history sidebar ([39fe627](https://github.com/rasagyavatsal/HomeoRemedica/commit/39fe627b0ecc9b5f045f586d118f45f794268c9d))
* polish chat composer, bubbles, and history sidebar ([cad3fea](https://github.com/rasagyavatsal/HomeoRemedica/commit/cad3fea8a8b6fea72fc6163a9a28d1177504a1bd))
* position empty symptom search overlay below the input ([c68ad27](https://github.com/rasagyavatsal/HomeoRemedica/commit/c68ad27c1d6729f4145aed25d0dcea26e384c349))
* preserve focus during preview autoplay ([cb58ffd](https://github.com/rasagyavatsal/HomeoRemedica/commit/cb58ffdb6e04fac33d533c920dfe4a88ea7786b4))
* preserve focus during preview autoplay ([41323d7](https://github.com/rasagyavatsal/HomeoRemedica/commit/41323d74108d00a035a2d76ed4da80054350e7b9))
* **previews:** align demo inputs and case labels ([15ffeed](https://github.com/rasagyavatsal/HomeoRemedica/commit/15ffeeda16e61de0be3a9f200ac0d80e3a17ed64))
* **previews:** align demo inputs and case labels ([c971fcf](https://github.com/rasagyavatsal/HomeoRemedica/commit/c971fcf0b5aeaf8b1665e98f87d1b794887571ba))
* **previews:** deduplicate case fixtures ([93cc338](https://github.com/rasagyavatsal/HomeoRemedica/commit/93cc3382775e0ad5f654f9a64e440eb5fc771d1e))
* **previews:** match production layouts across viewports ([61462eb](https://github.com/rasagyavatsal/HomeoRemedica/commit/61462eb9a728b9121db373920458f12cac1af152))
* **previews:** match saved case workflow ([30a0fc0](https://github.com/rasagyavatsal/HomeoRemedica/commit/30a0fc0eeb9ed37f3230f614a522b72440ba9ebe))
* **previews:** match saved case workflow ([a88f4ff](https://github.com/rasagyavatsal/HomeoRemedica/commit/a88f4ff34862474259ca43f5d27c37e052a2d524))
* **previews:** remove duplicated headers ([bb18fd7](https://github.com/rasagyavatsal/HomeoRemedica/commit/bb18fd7c0b558478163ed137d284bb0d739a330b))
* **previews:** remove duplicated headers ([ce3e758](https://github.com/rasagyavatsal/HomeoRemedica/commit/ce3e758a1023d3c6043f879168fb1e8713fcee64))
* **pricing:** center pricing elements vertically ([fcfa441](https://github.com/rasagyavatsal/HomeoRemedica/commit/fcfa44137bc1a8d99176b29cef20fa51c77376c4))
* **pricing:** keep footer below the first viewport ([e48e3b7](https://github.com/rasagyavatsal/HomeoRemedica/commit/e48e3b7f801f6a844fc8be2cbeda21094220fd69))
* **pricing:** remove how-it-works section and unify account menu ([cd510f5](https://github.com/rasagyavatsal/HomeoRemedica/commit/cd510f55a6b2d1171ced725fac978c20b30787eb))
* **pricing:** remove top-up hero copy ([32d2e99](https://github.com/rasagyavatsal/HomeoRemedica/commit/32d2e9939b7566e24de1a91855fd09762bfa4e27))
* provide Firebase config during App Hosting builds ([801ab5e](https://github.com/rasagyavatsal/HomeoRemedica/commit/801ab5e8f08f6896c999ab57b0cbfb83a9ccf2f1))
* **rag:** harden Cloud Run container ([bb0ca31](https://github.com/rasagyavatsal/HomeoRemedica/commit/bb0ca3194b0e487bfac52533766ee28895d4e53e))
* remove decorative curved lines ([9b3fedb](https://github.com/rasagyavatsal/HomeoRemedica/commit/9b3fedbef7b428f1143b42b01458848d804a5a5a))
* remove decorative curved lines ([c751a0a](https://github.com/rasagyavatsal/HomeoRemedica/commit/c751a0a7055a73a35a550b5521cbce51e55564f2))
* run package scripts with node 24 ([cd87740](https://github.com/rasagyavatsal/HomeoRemedica/commit/cd8774032fd17720173f2ab370f0caae17e109c6))
* run package scripts with node 24 ([563edc2](https://github.com/rasagyavatsal/HomeoRemedica/commit/563edc25da78cd77b7f3c262749011223e1e7833))
* **security:** harden application boundaries and deployments ([#136](https://github.com/rasagyavatsal/HomeoRemedica/issues/136)) ([0878a3c](https://github.com/rasagyavatsal/HomeoRemedica/commit/0878a3cb0be86d79b05e80068a58a7e808b51b16))
* **security:** harden input validation, payments integrity, headers, Firestore rules, and chat history subscription ([8071eb7](https://github.com/rasagyavatsal/HomeoRemedica/commit/8071eb7d12ce4fa1d9d28593102ca65a8f125c54))
* **security:** harden input validation, webhook crediting, headers, and Firestore rules ([572b8f3](https://github.com/rasagyavatsal/HomeoRemedica/commit/572b8f36a3f5842c0b8fb6807a8c8bb987a00e02))
* show hero preview results with symptoms ([73f32b6](https://github.com/rasagyavatsal/HomeoRemedica/commit/73f32b68d041817296bca7ce1537cf8660f7c25f))
* show hero preview results with symptoms ([1220837](https://github.com/rasagyavatsal/HomeoRemedica/commit/1220837bd58055d798278533e0b15cf41eca8978))
* smooth hero audience layout shifts ([a7c5c1a](https://github.com/rasagyavatsal/HomeoRemedica/commit/a7c5c1a25edf27dd42389870de32ea2c5014f8ba))
* sync preview themes without reload ([2a471c1](https://github.com/rasagyavatsal/HomeoRemedica/commit/2a471c1878fbfdb79602fe313643f2749edd85a1))
* sync preview themes without reload ([d73f10c](https://github.com/rasagyavatsal/HomeoRemedica/commit/d73f10c84afd9531c5b940cf26679dceed355830))
* sync theme after local storage clear ([edbd945](https://github.com/rasagyavatsal/HomeoRemedica/commit/edbd9455bfa473097a2180f6c0ca3bcacfaf87a8))
* **ui:** refine dialogs and sign-in actions ([6d9f009](https://github.com/rasagyavatsal/HomeoRemedica/commit/6d9f0094810779aed1b64fba7c1b614fa4e3aec1))
* update homepage browser title ([0b0b85f](https://github.com/rasagyavatsal/HomeoRemedica/commit/0b0b85f739fa8751cfdb86a1823f964fe0777268))
* update homepage browser title ([df65e43](https://github.com/rasagyavatsal/HomeoRemedica/commit/df65e431482d7bc53a45f3b485a54e73a83eea18))
* use remedies database release 2026-07-27 ([ebf55f3](https://github.com/rasagyavatsal/HomeoRemedica/commit/ebf55f3849a4e4c43f206f6e6167edffb231b67b))
* use remedies database release 2026-07-27 ([072db99](https://github.com/rasagyavatsal/HomeoRemedica/commit/072db998969136fe4c3b94688b55af423d564acc))
* use remedies database release 2026-07-28 ([e9e48a6](https://github.com/rasagyavatsal/HomeoRemedica/commit/e9e48a66986844fd4d8f478f28e14bb9dfb9d2a4))
* use remedies database release 2026-07-28 ([0d5e0bc](https://github.com/rasagyavatsal/HomeoRemedica/commit/0d5e0bc8fc3e1ee160cd904a56e8a188092880a0))
* use transparent browser favicons ([b678a67](https://github.com/rasagyavatsal/HomeoRemedica/commit/b678a678c1499d5246fe8cfdf5c9ddb06d334afe))
* use transparent browser favicons ([1b95dc3](https://github.com/rasagyavatsal/HomeoRemedica/commit/1b95dc36d186056e27a27637d877ac216f9b2265))


### Documentation

* clarify migration record ([2475d70](https://github.com/rasagyavatsal/HomeoRemedica/commit/2475d701e14eea19f45e824f6eaead13e337f291))
* clarify migration record ([c23270a](https://github.com/rasagyavatsal/HomeoRemedica/commit/c23270a9a35c46884278e06aaec4cf98a00d98ca))
* clarify symptom search instructions ([5059949](https://github.com/rasagyavatsal/HomeoRemedica/commit/50599496293e99b347b159783de98b04fa7d8369))
* clarify symptom search instructions ([1908c92](https://github.com/rasagyavatsal/HomeoRemedica/commit/1908c92ac72c4c8407a307cd74d274ec597f77b7))
* explain App Hosting GitHub connection ([5484382](https://github.com/rasagyavatsal/HomeoRemedica/commit/54843821d4473425f7263ebb95e14edb71784c1d))
* **legal:** refresh privacy policy and terms for the chat-only service ([87c0c9e](https://github.com/rasagyavatsal/HomeoRemedica/commit/87c0c9e56fd42deb006ca922814ffde746402f07))
* **legal:** refresh privacy policy and terms for the chat-only service ([df7242d](https://github.com/rasagyavatsal/HomeoRemedica/commit/df7242d156bb7f2545799b12e134a19c7072811c))
* record development App Hosting deployment ([0e0f3fc](https://github.com/rasagyavatsal/HomeoRemedica/commit/0e0f3fc67e9a1a2704a4308c54be037b44fc9021))
* rewrite README for the chat-only service ([71d64a6](https://github.com/rasagyavatsal/HomeoRemedica/commit/71d64a699831096b229fee02c305aca608e38e20))
* rewrite README for the chat-only service ([a6b1396](https://github.com/rasagyavatsal/HomeoRemedica/commit/a6b13969f517651d6308a8b6ac29e218bc4edd07))
* rewrite web readme ([4d555ce](https://github.com/rasagyavatsal/HomeoRemedica/commit/4d555ce33d62d105a2aa0719636b85d8b6d630f0))
* rewrite web readme ([9f04369](https://github.com/rasagyavatsal/HomeoRemedica/commit/9f043697c6778735de4654ca0a28a041dddf896f))
