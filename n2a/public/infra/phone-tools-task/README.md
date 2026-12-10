# Full phone tool integration check

This task does not select or hide tools. It uses the same complete native catalog as the repair and meeting examples. Three scripted events request one combined proposal, approve it, and ask for verification. The model must find the phone contact, inspect existing records, and propose five writes across Notes, Clock, Files and SMS.

The evaluator checks actual saved records, message count, approval/action receipts, no writes before approval, no repeated writes after verification, and a completed final response. It is a deterministic integration case, not an exhaustive judgment of all App behaviors. Unit tests cover the broader catalog and business constraints.

Use Studio with **manual/script decisions**, Debug off, and keep the visual phone open for scripted user inputs. CLI runs can use `--user-policy manual --user-input-mode direct`.
