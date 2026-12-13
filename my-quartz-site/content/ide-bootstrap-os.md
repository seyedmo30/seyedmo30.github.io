---
title: "راهنمای نصب ابزار توسعه و میانبرهای VS Code"
seoTitle: "راهنمای نصب ابزار توسعه و میانبرهای VS Code"
description: "در این یادداشت، میانبرها و عیب‌یابی محیط توسعه، پیکربندی Zsh و Tmux و نکته‌های GitLab و Ubuntu مرور می‌شوند."
tags:
  - "VS Code"
  - "ابزار توسعه"
  - "راهنما"
---

موارد نصب تو یک نگاه



- Google Chrome
- Visual Studio Code
- DBeaver
- PostgreSQL
- Golang
- Git
- Zsh
- Oh My Zsh -> manual + plugin
- Codex CLI
- Node.js
- NPM
- NVM
- KDE Plasma Standard
- go mod tidy -> gitlab token
- persian keyboard
- golang devle (debugger) -> json
- 

چیزایی که باید رو vscode نصب شه :

Git Graph  ----    mhutchie.git-graph

git lens  -  eamodio.gitlens

Error Lens  ---    usernamehw.errorlens


Prettier - Code formatter ---  esbenp.prettier-vscode


streetsidesoftware.code-spell-checker  غلط املایی

AMiner.codegeex  - اتو کامپلیت چینی

 RobertOstermann.inline-parameters-extended     -   نام هر پارام توی فانکشن ها کمرنگ می نویسه

finntenzor.change-case   -   برای تغییر pascal case to camel case  باید ابتدا پکیج زیر رو نصب کنید


## میانبرهای محیط توسعه

+ go to definition (ctrl + shit + click)

میره جایی که تابع تعریف شده

+ go to impelemention  (ctrl + shift + space)

اگر اینترفیس باشه جایی که اون رو کانکریت کرده

+ go to refrence  (ctrl + click)

میره جاهایی که از این فانکشن استفاده شده

+ go to symbol

نمایش فانکشن ها ، استراکت ها و کلاس ها در صفحه

+ peek definition (ctrl + space)

برای دسترسی به پارامتر های تابع

+ go back (alt + leftArrow)

کار قبلی که انجام دادیم

+ go forward (alt + rightArrow)

بازگشت به کاری که انجام دادیم

+ fold /unfold all 

 کولپس  و اکسپند تمام صفحه

## ابزارهای عیب‌یابی محیط توسعه

برای debug توی main.go 
#### ...... project/.vscode/launch.json 


#### key map

`~/.config/Code/User/keybindings.json`

```
// Place your key bindings in this file to override the defaults
[
    {
        "key": "ctrl+k ctrl+5",
        "command": "-editor.foldLevel5",
        "when": "editorTextFocus && foldingEnabled"
    }
]

```

### dynamic title merge request by last commit :

وقتی یه برنچ جدید میسازیم ، تایتل اون همیشه اولین کامیت هست و باید دستی تغییرش بدیم ، ولی با این اسکریپت می شه همیشه متنش رو متناسب با آخرین کامیت ، آپدیت کرد 

```bash

#!/usr/bin/env bash
set -euo pipefail

API="https://git.srxx.org/api/v4"
TOKEN="${GITLAB_TOKEN:-}"

# --- Validation ---
if [[ -z "$TOKEN" ]]; then
  echo "❌ GITLAB_TOKEN is not set"
  exit 1
fi

if ! command -v jq >/dev/null 2>&1; then
  echo "❌ jq not installed"
  exit 1
fi

# --- Detect project path from git remote ---
REMOTE_URL=$(git remote get-url origin 2>/dev/null || echo "")
if [[ -z "$REMOTE_URL" ]]; then
  echo "❌ Could not detect git remote"
  exit 1
fi

# Extract project path (works for SSH and HTTPS)
case "$REMOTE_URL" in
  ssh://git@*/* ) PROJECT_PATH="${REMOTE_URL#ssh://git@*/}" ;;
  git@*:* )      PROJECT_PATH="${REMOTE_URL#*:}" ;;
  http*://* )    PROJECT_PATH="${REMOTE_URL#*git.srxx.org/}" ;;
  * )            echo "❌ Unrecognized remote URL format: $REMOTE_URL"; exit 1 ;;
esac

PROJECT_PATH="${PROJECT_PATH%.git}"
echo "🔍 Searching project: $PROJECT_PATH"

# --- Get project ID dynamically ---
PROJECT_ID=$(curl -s --header "PRIVATE-TOKEN: $TOKEN" \
  "$API/projects?search=$(basename $PROJECT_PATH)" | jq -r \
  ".[] | select(.path_with_namespace==\"$PROJECT_PATH\") | .id")

if [[ -z "$PROJECT_ID" ]]; then
  echo "❌ Could not find project ID for '$PROJECT_PATH'"
  exit 1
fi

echo "✅ Found project ID: $PROJECT_ID"

# --- Fetch info ---
BRANCH=$(git rev-parse --abbrev-ref HEAD)
LAST_COMMIT_MSG=$(git log -1 --pretty=%s)

# --- Fetch merge requests for current branch ---
RESPONSE=$(curl -s --header "PRIVATE-TOKEN: $TOKEN" \
  "$API/projects/$PROJECT_ID/merge_requests?state=all&source_branch=$BRANCH")

MR_IID=$(echo "$RESPONSE" | jq -r '.[0].iid // empty')

if [[ -z "$MR_IID" ]]; then
  echo "❌ No merge request found for branch '$BRANCH'"
  echo "🔍 Raw API output:"
  echo "$RESPONSE"
  exit 1
fi

# --- Update MR title ---
curl -s --request PUT \
  --header "PRIVATE-TOKEN: $TOKEN" \
  --data-urlencode "title=$LAST_COMMIT_MSG" \
  "$API/projects/$PROJECT_ID/merge_requests/$MR_IID" >/dev/null

echo "✅ Updated MR !$MR_IID title → \"$LAST_COMMIT_MSG\""



```
# bootstrap os
### env

```
ZSH=/home/mo30/.oh-my-zsh
GOPATH=/home/mo30/go
GOPRIVATE=git.srxx.org
GITLAB_TOKEN=glpat-***
SHELL=/usr/bin/zsh

```

### zsh

+ which zsh

`/usr/bin/zsh`


+  nano ~/.zshrc

```
export ZSH="$HOME/.oh-my-zsh"
ZSH_THEME="robbyrussell"
source $ZSH/oh-my-zsh.sh
plugins=(
  git
  docker
  ssh-agent
  z
  sudo
  history
  extract
  colored-man-pages
)


PROMPT='${ret_status} %{$fg[green]%}%n@%{$reset_color%} %{$fg[cyan]%}%~%{$reset_color%} $(git_prompt_info) '

alias gg='pkill -HUP -f mutter-x11-frames || pkill -f mutter-x11-frames'
```

+ در نهایت برای اعمال

`source ~/.zshrc`

### tmux

### gitlab

+ اول بهتره کلید گیت با کلید ssh  ایمیل یکی داشته باشن

```
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
ssh-keygen -t ed25519 -C "you@example.com"
```

+ باید توی گیت لب این رو اضافه کنید 

`cat ~/.ssh/id_ed25519.pub`


+ حتما سطح دسترسی رو تنظیم کنید

```
sudo chown mo30:mo30 /home/mo30/.ssh/config
sudo chmod 600 /home/mo30/.ssh/config
sudo chmod 700 /home/mo30/.ssh    
sudo chmod 600 /home/mo30/.ssh/id_rsa   
sudo chmod 644 /home/mo30/.ssh/id_rsa.pub
```


+ اگر ssh  بزنید باید پاسخ بگیرید :

`ssh -T  git@git.srxx.org `

Welcome to GitLab, @mo30.developer!




+ باید توی کافیگ اضافه کنید

`nano ~/.ssh/config`

```

Host git.srxx.org
    HostName 157.180.85.51
    Port 22
    IdentityFile ~/.ssh/id_ed25519
    ProxyCommand /usr/bin/nc -x 127.0.0.1:1080 %h %p

```

+ کانفیگ گیت 

`cat ~/.gitconfig`

```
[user]
        name = mo30
        email = mo30.developer@gmail.com
        signingkey = ******
[commit]
        gpgsign = true
[url "ssh://git@git.srxx.org/"]
        insteadOf = https://git.srxx.org/
```
 
 ### music
+ Audacious

موزیک پلیر خوب


+ sudo apt install playerctl

+ sudo apt install pulseaudio-utils -y

میشه با این پکیج کوچیک hot key  اضافه کرد

و در نهایت باید توی کاستوم ها ، اینا رو ست کنیم

`dconf load /org/gnome/settings-daemon/plugins/media-keys/ < media-keys-backup.dconf`

فایل زیر باید لود بشه 
```
[/]
custom-keybindings=['/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/custom0/', '/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/custom1/', '/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/custom2/', '/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/custom3/', '/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/custom4/', '/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/custom5/', '/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings/custom6/']

[custom-keybindings/custom0]
binding='<Control><Alt>KP_Multiply'
command='playerctl -p audacious play-pause'
name='Pause Audacious'

[custom-keybindings/custom1]
binding='<Control><Alt>KP_Add'
command='playerctl -p audacious next\n'
name='Next Audacious'

[custom-keybindings/custom2]
binding='<Control><Alt>KP_Subtract'
command='playerctl -p audacious previous'
name='prevus Audacious'

[custom-keybindings/custom3]
binding='<Control><Alt>KP_Left'
command='playerctl -p audacious position 10-'
name='Rewind 10s'

[custom-keybindings/custom4]
binding='<Control><Alt>KP_Right'
command='playerctl -p audacious position 10+'
name='Forward 10s'

[custom-keybindings/custom5]
binding='<Control><Alt>KP_Up'
command='pactl set-sink-volume @DEFAULT_SINK@ +5%'
name='Volume Up'

[custom-keybindings/custom6]
binding='<Control><Alt>KP_Down'
command='pactl set-sink-volume @DEFAULT_SINK@ -5%'
name='Volume Down'
```
### Ubuntu 24.04 — Wayland / Xwayland resize bug:

اینو تو zsh  بیفزای

`alias gg='pkill -HUP -f mutter-x11-frames || pkill -f mutter-x11-frames'`

### clipboard


+ diodon


### tmux

sudo nano ~/.tmux.conf

```
set -g mouse on
set -g pane-border-status top
set -g pane-border-format "#{pane_current_command} | #{pane_current_path}"
```

tmux source-file ~/.tmux.conf