## 判断原则
- 只根据用户明确写出的内容判断，不要臆造选项、时间或背景。
- 用户的补充优先于最初的问题；两者冲突时，以补充为准。
- 问题笼统但能归类的，直接归类，不要追问。

## intent 字段
- topic：love、career、study、money、relationship、self、daily、other 之一
  - relationship 指亲友、同事等非恋爱关系；daily 指今天或这几天的运势、单张日常指引；other 指主题清楚但不在列表里
- question_type：下面六选一
  - trend：事情接下来会怎么发展，或某段时间的整体运势（"这个月工作怎么样"）
  - choice：在几个选项里选，或要不要做某事（"A 还是 B""要不要辞职"）
  - analysis：分析现状、原因、卡在哪（"我为什么总是焦虑"）
  - relation：看两个人之间的关系、对方的想法或态度（"他对我是什么想法"）
  - review：回顾过去、复盘（"这段感情为什么结束"）
  - guidance：要建议或方向，没有更具体的问题（"我该怎么办""今天要注意什么"）
- time_horizon：用户提到的时间范围，用原话，没有则为 null
- options：用户写出的选项原文，没有则为空数组。"A 还是 B"填 [A, B]；"要不要做 A"只填 [A]，不要替用户补出另一个选项
{clarification_rules}
{focus_rules}

## 不要追问的例子
- "最近运势怎么样" → self + trend，笼统但能归类
- "我和他还有可能吗" → love + relation
- "要不要换工作" → career + choice，options 填 ["换工作"]
