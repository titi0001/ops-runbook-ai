# ============================================================
# ZSH COMPLETION
# ============================================================

# Completions do Homebrew
FPATH="$(brew --prefix)/share/zsh/site-functions:$FPATH"
FPATH="$(brew --prefix)/share/zsh-completions:$FPATH"

autoload -Uz compinit
compinit

# Menu de opções ao pressionar TAB
zstyle ':completion:*' menu select

# Ignorar diferença entre maiúsculas/minúsculas
zstyle ':completion:*' matcher-list 'm:{a-zA-Z}={A-Za-z}'


# ============================================================
# ZSH AUTOSUGGESTIONS
# ============================================================

source "$(brew --prefix)/share/zsh-autosuggestions/zsh-autosuggestions.zsh"


# ============================================================
# ZSH SYNTAX HIGHLIGHTING
# Deve permanecer próximo ao final
# ============================================================

source "$(brew --prefix)/share/zsh-syntax-highlighting/zsh-syntax-highlighting.zsh"
