import type { LabMeta } from "./core";

// AIF-C01: with 1% fraud, a model can be 99% "accurate" while missing most fraud. Pick the threshold on recall and
// precision, and track a metric that shows misses.

export const FRAUD_META: LabMeta = {
  slug: "fraud-model-misses-fraud",
  misses: /deploy:flood|deploy:miss/,
  exam: "aif-c01",
  code: "AIF-C01",
  title: "The fraud model misses real fraud",
  svcName: "SageMaker AI",
  minutes: 10,
  firstPage: "monitor",
  ticket: {
    id: "INC-3311", sev: "Sev 3", title: "Fraud model missing real fraud", from: "Ravi Menon, Fraud operations",
    body: "Chargebacks hit $41,000 this week, but the model dashboard says it's [[99.4% accurate|With only 1% fraud, a model that flags nothing is 99% accurate. Accuracy hides misses on rare classes.]]. Last month someone [[raised the threshold to cut false alarms|A higher threshold flags fewer transactions: fewer false positives, more false negatives.]]. We need the model to [[catch at least 80% of fraud|That's recall: TP ÷ (TP + FN).]], but my team can't review a flood of alerts: [[at least half of what it flags must be real fraud|That's precision: TP ÷ (TP + FP).]]. Please fix it and make sure the dashboard would have warned us.",
  },
  task: "Northwind's card-fraud model is about to go live. Fraud ops need it to [[catch at least 80% of fraud|Recall ≥ 80%.]] while keeping [[at least half of its alerts real|Precision ≥ 50%.]]. Pick and deploy a decision threshold that does both, and set the dashboard to a metric that [[shows missed fraud|Accuracy doesn't, when fraud is only 1% of transactions.]].",
  domain: "Exam domains: Fundamentals of AI and ML (20%) · Applications of Foundation Models (28%)",
  practise: ["Confusion matrix: TP, FP, FN, TN", "Precision vs recall, and when each matters", "Why accuracy misleads on imbalanced data", "How the decision threshold trades one off against the other"],
  alarm: {
    trouble: ["FraudLosses", "62 of 100 fraud cases missed last week · $41k chargebacks", "Recall and precision on target · losses back to normal"],
    guided: ["LaunchReadiness", "Threshold not yet meeting fraud ops' targets", "Model meets recall and precision targets"],
  },
  cheer: {
    trouble: ["Ravi Menon", "Today's replay caught over 80% of the fraud and the queue is manageable. That's a huge difference, thank you! 🙌"],
    guided: ["Ravi Menon", "Those numbers work for my team. Ship it!"],
  },
  expert: "monitoring (accuracy looks fine) → dataset (1% fraud) → evaluation: read the confusion matrix → find a threshold with recall ≥ 80% and precision ≥ 50% → deploy → track recall. About 6 minutes.",
  labels: {
    "page:data": "Checked the dataset's class balance", "page:eval": "Opened the model evaluation", "th:look": "Tried different thresholds",
    "deploy:ok": "Deployed a threshold that meets both targets", "deploy:flood": "Deployed a threshold that floods analysts (precision too low)",
    "deploy:miss": "Deployed a threshold that still misses too much fraud", metric: "Switched the dashboard to a metric that shows missed fraud",
  },
  steps: [
    { ev: "page:data", page: "data", text: "Open **Datasets** › **card-transactions**. What share of transactions are fraud?", say: "The dashboard says 99.4% accurate. Before trusting that, look at how rare fraud is." },
    { ev: "page:eval", page: "eval", text: "Open **Model evaluation**. Read the **confusion matrix** at the current threshold, 0.95. How many fraud cases does it miss?", say: "Only 1% of transactions are fraud. So 'accurate' can still mean missing most of it. The confusion matrix shows the misses." },
    { ev: "th:look", page: "eval", text: "Move the **threshold** slider. Watch recall and precision change in opposite directions.", say: "Lower thresholds flag more: recall goes up, precision goes down. Find where both targets are met." },
    { ev: "deploy:ok", page: "endpoint", text: "On **Endpoints** › **fraud-scorer**, set the threshold to one that meets **recall ≥ 80%** and **precision ≥ 50%**, then **Update endpoint**.", say: "Found it? Deploy that threshold to the live endpoint." },
    { ev: "metric", page: "monitor", text: "On **Model monitor**, change the tracked metric from **Accuracy** to one that shows missed fraud.", say: "Last part: make sure the dashboard would have warned you. Accuracy wouldn't." },
  ],
  hints: [
    "Fraud is only 1% of transactions. Look at the confusion matrix on Model evaluation, not the accuracy number.",
    "Recall = caught fraud ÷ all fraud. Precision = caught fraud ÷ everything flagged. Lower the threshold until recall reaches 80%, and check precision is still at least 50%.",
    "A threshold of 0.40 or 0.45 meets both targets. Deploy it on the endpoint, then switch Model monitor to Recall (or F1).",
  ],
  learn: [
    "With **imbalanced classes** (1% fraud), **accuracy is misleading**: flagging nothing at all scores 99%.",
    "**Recall** = TP ÷ (TP + FN): how much of the real fraud you catch. Use it when **missing a positive is costly** (fraud, disease).",
    "**Precision** = TP ÷ (TP + FP): how many alerts are real. Use it when **false alarms are costly** (spam filters, analyst time).",
    "The **threshold** trades them off: lower it for more recall, raise it for more precision. **F1** balances both in one number.",
  ],
  quiz: [
    { q: "A fraud-detection model is 99% accurate, but the company is still losing money to fraud. Only 1% of transactions are fraudulent. Which metric should the team focus on to measure how much fraud the model catches?", o: ["Accuracy", "Recall", "Specificity", "R-squared"], a: 1, why: "Recall measures the share of actual fraud the model catches. With rare positives, accuracy stays high even when most fraud is missed. R-squared is for regression." },
    { q: "An email classifier sends messages to a spam folder. Users complain that important emails end up in spam. Which metric should the team improve?", o: ["Recall", "Precision", "Mean absolute error", "Perplexity"], a: 1, why: "Important emails marked as spam are false positives. Higher precision means fewer of them. MAE is for regression, perplexity for language models." },
    { q: "A binary classifier outputs a probability. The team lowers the decision threshold from 0.9 to 0.4. What is the most likely effect?", o: ["Recall decreases and precision increases.", "Recall increases and precision decreases.", "Both recall and precision increase.", "Accuracy is guaranteed to increase."], a: 1, why: "A lower threshold flags more cases: more true positives (higher recall) but also more false positives (lower precision)." },
  ],
  rootCause: {
    question: "What was the root cause?", multi: true, right: ["th", "acc"],
    options: [["th", "The threshold was raised to 0.95, so most fraud scored below it and wasn't flagged"], ["acc", "The dashboard tracked accuracy, which stays high when fraud is only 1% of transactions"], ["data", "The training data had no fraud examples at all"], ["big", "The model is too small and needs a larger foundation model"], ["drift", "Customer behavior drifted, so the model needs retraining"]],
    wrongNote: "The 0.95 threshold missed most fraud, and accuracy hid it. The model itself was fine.",
  },
  launch: ["Loaded dataset card-transactions (10,000 labeled)", "Trained model fraud-xgb-v3", "Deployed endpoint fraud-scorer", "Started model monitor", "ticket"],
  nav: [
    { title: "SageMaker AI", big: true, items: [] },
    { title: "Data", items: [["data", "Datasets"]] },
    { title: "Models", items: [["eval", "Model evaluation"]] },
    { title: "Inference", items: [["endpoint", "Endpoints"]] },
    { title: "Governance", items: [["monitor", "Model monitor"]] },
  ],
  greeting: {
    trouble: "Hi! I'm on call with you. Ask me what any metric or chart means, or click 🎯 and point at something. I'll explain everything except the fix itself.",
    guided: "Hi! Ask me anything while you work: what precision means, how to read the matrix, or why accuracy misleads. Click 🎯 to point at something on screen.",
  },
  chips: {
    monitor: ["Why is accuracy misleading here?", "What is F1?"],
    data: ["What is class imbalance?"],
    eval: ["How do I read a confusion matrix?", "Precision vs recall?", "What does the threshold do?"],
    endpoint: ["What is an endpoint?", "Does changing the threshold retrain the model?"],
  },
  kb: [
    { re: /confusion|matrix|tp|fp|fn|tn|true positive|false/i, t: "A **confusion matrix** counts four outcomes. **True positive (TP)**: fraud, flagged. **False negative (FN)**: fraud, missed. **False positive (FP)**: legit, flagged by mistake. **True negative (TN)**: legit, left alone.", exam: "Missed fraud = false negatives. False alarms = false positives." },
    { re: /precision.*recall|recall.*precision/i, t: "**Recall** = TP ÷ (TP + FN): of all real fraud, how much you caught. **Precision** = TP ÷ (TP + FP): of everything you flagged, how much was real. Lowering the threshold raises recall and lowers precision.", exam: "Costly misses (fraud, cancer screening) → recall. Costly false alarms (spam) → precision." },
    { re: /\bf1\b|f1 score/i, t: "**F1** is the harmonic mean of precision and recall. It's high only when both are high, so it's a good single number for imbalanced problems.", exam: "Balance precision and recall in one metric → F1 score." },
    { re: /accura|misleading/i, t: "**Accuracy** = correct ÷ total. With 1% fraud, a model that flags *nothing* is 99% accurate. On imbalanced data accuracy hides exactly the cases you care about.", exam: "Imbalanced dataset → don't rely on accuracy. Use precision, recall, F1 or AUC." },
    { re: /imbalanc|class balance|rare|1%/i, t: "**Class imbalance** means one class is much rarer than the other (here 1% fraud). Models and metrics both tend to favor the common class. Fixes include better metrics, resampling, class weights, or more examples of the rare class.", exam: "Rare positive class → watch recall, consider oversampling or class weights." },
    { re: /threshold|cut.?off|0\.\d/i, t: "The model outputs a **fraud score** from 0 to 1. The **threshold** is the cut-off: scores at or above it get flagged. Changing it doesn't retrain anything; it only moves the line between flag and don't flag.", exam: "Trade precision for recall without retraining → adjust the threshold." },
    { re: /retrain|drift/i, t: "Changing the threshold **doesn't retrain** the model. Retraining is for when the model itself is wrong, for example when customer behavior **drifts** away from the training data. Model Monitor can detect drift.", exam: "Detect data or quality drift in production → SageMaker Model Monitor." },
    { re: /endpoint|deploy|inference/i, t: "An **endpoint** serves the model in real time: the payments system sends a transaction and gets back a fraud score and a flag. The threshold is part of the endpoint's configuration here." },
    { re: /monitor|dashboard|alarm/i, t: "**Model Monitor** tracks the live model's quality and data over time and can raise alarms. It only helps if it tracks a metric that shows the problem you care about." },
    { re: /auc|roc/i, t: "**AUC-ROC** measures how well the scores separate the classes across *all* thresholds. It's useful for comparing models; you still need to pick one threshold to use them.", exam: "Compare classifiers independent of threshold → AUC." },
    { re: /exam lens/i, t: "**Exam lens** highlights phrases in the ticket the way exam questions use them, with a note on what each one points to." },
  ],
};
