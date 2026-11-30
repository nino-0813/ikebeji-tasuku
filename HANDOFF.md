# イケベジ進行ボードの引き継ぎ

基準確認日 2026-11-30 JST。コードの既定ブランチ `main` は確認時点で [`3230a43e`](https://github.com/nino-0813/ikebeji-tasuku/commit/3230a43e307eeb07182823cdb83299f247c61cbd)。

MacBook ProとMac miniは共通の [`HANDOFF.md`](https://github.com/nino-0813/ikebeji-tasuku/blob/docs/codex-handoff/HANDOFF.md) を使います。

## 目的と現在の状態

複数の業務領域の案件、目標、タスクを追うNext.js / TypeScript / Supabaseアプリです。担当者と期限を残し、進行が止まっているタスクを見つけます。

共有 `main` にはメールログイン、領域を切り替える共通ナビゲーション、With Dockの月次目標入力の変更があります。顧客フォローを扱う共有ブランチ `codex/with-dock-redesign` は `3c67fcc8` です。

## 次の作業

共有ブランチの最新を確認し、検証環境でサインイン、担当する案件の一覧、月次目標の変更・保存、他領域のナビゲーションを確認します。

## 起動・検証

`npm ci`、`npm run dev`、`npm run lint`、`npm run build`。月次管理の単体テストは `node --test tests/dock-cash.test.mjs`。

- [セットアップと運用](README.md)

## Macを切り替えるとき

1. **着手前**に `git status --short --branch` で作業ツリーを確認し、下の手順でGitHubの最新の引き継ぎを読みます。作業するコードのブランチ、先端コミット、更新する項目を確認します。担当と作業中の項目が重なる場合は、作業を分けてから開始します。
2. **作業中**は、別のMacから続ける可能性のある差分を、案件の共有ルールに沿って作業ブランチへコミット・プッシュします。共有したブランチ名とコミットIDを残します。手元にしかない差分や素材は作業元のMacを記録し、共有待ちと明記します。
3. **終了・中断時**に `docs/codex-handoff` の最新版を再取得し、このファイルに完了・検証結果・続きの1手・コードの参照先を反映します。別々の作業は項目を分けて同じファイルに記録し、変更箇所が重なった場合は両方の記録を照合して統合します。
4. 文書をコミットして `docs/codex-handoff` へプッシュし、GitHub上で確認します。先に他の更新が入ってプッシュが拒否されたら、最新版を取り直して両方の変更を統合してから再試行します。強制プッシュは使いません。

このリポジトリには公開できる進捗だけを記載します。未公開の進捗や素材は承認済みの非公開保管先を使います。会話原文と秘密値はGitに含めません。

### コードの作業ブランチから読む

リポジトリのルートで次を実行すると、作業ブランチを切り替えずに読めます。

```bash
git fetch origin refs/heads/docs/codex-handoff:refs/remotes/origin/docs/codex-handoff &&
  git show refs/remotes/origin/docs/codex-handoff:HANDOFF.md
```

## 今後の更新

更新日時（JST）、作業したMac、項目、状態（作業中・共有待ち・確認待ち・完了）、コードのブランチとコミット、検証結果、次の1手を記録します。共通の進捗欄を更新し、必要な判断と理由は残します。
