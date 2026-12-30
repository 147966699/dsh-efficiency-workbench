# 效能平台工作台 · Efficiency platform workbench

一个非官方 DSH 界面插件：在左侧栏常驻 **效能平台工作台** 入口，点开后是主内容区里的工作台页面。登录效能平台后，可以查看 **我的需求（USER_STORE）** 和 **我的 BUG**，手动刷新、搜索、按版本与状态筛选，点开查看详情、附件和按经办人分组的子任务；可以为需求创建子任务、切换子任务状态，也可以切换需求或 BUG 的状态。

仓库 / Repository: <https://github.com/147966699/dsh-efficiency-workbench> · License: MIT

A local DSH interface plugin. It adds a persistent **Efficiency platform workbench** entry to the left sidebar and a main-area workbench page. After signing in it shows my USER_STORE requirements and BUG items, lets me refresh, search and filter by version and status, inspect details, attachments and subtasks grouped by assignee, create a subtask for a requirement, change a subtask status, and change a requirement or BUG status.

## 安装与使用

这是在 DSH `^0.4.0-rc.1` 上开发和使用的本地插件。仓库只包含插件源码，不包含登录凭据或业务数据。

1. 克隆本仓库到本机一个目录：

   ```bash
   git clone git@github.com:147966699/dsh-efficiency-workbench.git
   # 或者 git clone https://github.com/147966699/dsh-efficiency-workbench.git
   ```

2. 在 DSH 的 **插件 / Plugins → 添加插件 / Add plugin** 中选择克隆下来的目录，然后启用 **效能平台工作台**。
3. 首次打开时填写服务器地址、手机号和密码。服务器地址默认为 `https://devops-prod.qzhlkj.net`，可在登录页修改（例如测试环境地址）；末尾的 `/devops` 会自动去掉。

登录后显示 **我的需求** / **我的 BUG** 两个页签。可以：
   - 点 **刷新** 重新读取两边的列表；
   - 用搜索框按标题、编号、经办人、项目、内容搜索，用 **所属版本**、**状态** 下拉框筛选；
   - 点开左边任意一条，在右侧看详情、字段、原型/UI 地址、富文本内容（图片可点开预览）、附件、子任务进度和按经办人分组的子任务列表（默认展开当前登录人的一组，其余组可点开）；
   - 在需求详情里点 **新建子任务**，或在子任务卡片右侧直接切换子任务状态；
   - 在需求或 BUG 详情里点 **变更状态**，选新状态后保存；
   - 右上角 **返回对话** 回到当前会话，**退出登录** 清除本机保存的登录凭据。

## 能做什么

| 区域 | 内容 | 数据来源 |
|---|---|---|
| 登录 | 用手机号 + 密码换取 `JSESSIONID` 会话；可记住登录信息 | `POST /devops/user/login` |
| 我的需求 | 当前账号的 `USER_STORE` 列表（服务端按 `queryMyTask` 口径返回） | `POST /devops/task/queryMyTask`，`type: "USER_STORE"` |
| 我的 BUG | 当前账号的 `BUG` 列表 | `POST /devops/task/queryMyTask`，`type: "BUG"` |
| 搜索与筛选 | 按标题、编号、经办人、项目、内容搜索；按所属版本、状态筛选 | 在已读取的列表响应上本地筛选 |
| 详情 | 标题、编号、类型、状态、优先级、各负责人、团队、部门、日期、项目/版本、环境、BUG 等级/来源、内容、进度、原型/UI 地址 | 上面列表响应里的 `TaskVO` 字段 |
| 内容与附件 | 富文本内容、图片预览；附件列表与下载（图片和附件经本机 Host 的 `asset` 路由代理，仅允许当前服务器的 `/devops/files/`） | `POST /devops/attachment/queryByTaskNo`；文件来自 `/devops/files/` |
| 子任务列表 | 当前选中的需求下的子任务，按经办人 + 团队分组（名称、故事点、状态；组头显示姓名、团队、完成数和故事点合计） | `GET /devops/subTask/queryByTaskNo?taskNo=…` |
| 子任务状态 | 在子任务卡片右侧切换状态（0 已关闭、1 待开始、2 处理中、3 已完成） | `POST /devops/subTask/modify`，只发送 `{ id, status }` |
| 新建子任务 | taskNo（当前需求）、名称、故事点 > 0、经办人、团队、状态 | 选项：`POST /devops/user/queryAll`、`GET /devops/team/queryAll`；写入：`POST /devops/subTask/add` |
| 切换状态 | 需求或 BUG 的状态，按各自的枚举选项切换 | `POST /devops/task/changeStatus` |

- **不做审批**：没有审批接口、没有审批页面或审批按钮。
- **没有定时刷新或后台轮询**：只有手动刷新，以及打开页面时用本机保存的凭据自动登录。
- 只有上表这些接口；插件不会请求其它服务、其它用户的数据，也不会修改需求/BUG 的其它字段。

### 我的任务的口径

`queryMyTask` 由服务端强制填入当前用户和 `subTaskFlag = 1`。按 `devops-server` 的 SQL，这意味着“我”是当前经办人 / 产品负责人 / 开发负责人 / 测试负责人之一，或者我是该编号下某个未删除子任务的经办人。插件不额外增减这个口径，只把服务端返回的 `USER_STORE` 行放进「我的需求」、`BUG` 行放进「我的 BUG」。

## 数据范围与限制

- **只读列表**：需求/BUG 的列表与详情字段都直接来自 `queryMyTask` 的响应，不在本机长期保存；页面数据只存在于当前插件实例的内存里，刷新、重开都会重新读取效能平台。
- **分页**：两边各自从第 1 页开始，每页 50 条（`pageSize = 50`），最多读 40 页（每类最多 2000 条）。如果服务端还有更多页，页面会显示“列表未取完”提示，不会静默当作完整列表。
- **子任务**：详情里的子任务列表用 `subTask/queryByTaskNo` 读取，这是详情“看子任务”所必需的只读接口；新建子任务只发送 `taskNo、name、days、userId、teamId、status` 六个字段（`content`、`versionId` 等不在本次范围内，不会发送）。
- **附件与图片**：附件列表用 `attachment/queryByTaskNo` 读取；图片和附件文件必须由当前登录的效能平台服务器 `/devops/files/` 提供，并经本机 Host 的 `asset` 路由带上登录 Cookie 读取。只有常见图片可以内联预览，其它附件只允许下载；单个文件上限 25 MB。
- **新建子任务校验**（页面和 Host 两侧都做）：
  - `taskNo` 必须是当前列表里的一条 USER_STORE 需求；
  - 名称去掉首尾空白后 1–200 个字符；
  - 故事点必须是大于 0 的数字，最多两位小数，不超过 100000（1 故事点 = 1 天 = 8 小故事点）；
  - 经办人、团队必须出现在刚读取的 `user/queryAll` / `team/queryAll` 选项里（避免写入无效 id）；
  - 状态只能是子任务枚举：0 已关闭、1 待开始、2 处理中、3 已完成。
- **切换状态校验**：只能切换当前已读取列表里的任务；状态必须属于该类型的枚举（需求 0–13，BUG 0–7）；与当前状态相同则不发出写请求。只发送 `{ id, status }`，不发送备注、设计评分等其它字段。
- **子任务状态校验**：只能切换当前需求下的子任务；状态必须是子任务枚举（0–3）；只发送 `{ id, status }` 给 `subTask/modify`。
- **不做审批**、不改经办人、不改其它字段、不评论、不删除、不建需求、不建 BUG。
- **凭据只存本机**：见下一节。除登录凭据外不保存业务数据。

## 登录凭据

- 勾选“在这台电脑上记住登录信息”时，登录成功后把服务器地址、手机号和密码写入 DSH 的 **本机凭据存储**（`ctx.credentials` 的 record，而不是插件配置或工作区文件）。记录键为
  `view-b5f8fe34-ee9f-478b-9236-376fb5d0de99/devops-login`，类型为 `grant`，`payload` 为 `{ v: 1, serverUrl, phone, password }`。
- 下次打开时 `GET state` 会用这条记录自动登录；如果服务端会话过期（返回业务码 10004），会重新登录一次并重试刚才的读操作。
- 不勾选时只在 Host 的内存里保留这次 `JSESSIONID` 会话（插件停用/进程重启后失效），不写凭据记录；如果之前有记录会被删除。
- 点 **退出登录** 会清除内存会话并删除这条本机凭据记录。**停用/卸载插件不会自动删除已有的凭据记录**；如果希望留下不留凭据，请在停用前先退出登录。
- 密码只流过插件页面 → 本机 Host 路由 → 本机 Host 的 `credentials` 存储；不会出现在 Host 的日志、错误响应或 `state` 响应里。页面只拿到“是否已保存”和服务器地址/手机号，用于预填登录表单。
- 插件不会把 DSH 凭据发送给效能平台之外的任何地址；服务器地址由用户在登录页填写，仅支持 http/https，默认 `https://devops-prod.qzhlkj.net`。

## Host 路由

所有路由都在 `/api/dsh-efficiency-workbench/*`，通过 `ctx.connection.fetch.register` 注册并由 `ctx.effect` 绑定插件生命周期；响应包含 `cache-control: no-store`。

| 方法与路径 | 请求体 | 成功响应（`ok: true` 时） |
|---|---|---|
| `GET state` | — | `connected`、`account`、`serverUrl`、`phone`、`saved`、`loginError` |
| `POST login` | `{ serverUrl, phone, password, remember }` | `account`、`serverUrl`、`saved`、`warning` |
| `POST logout` | — | `loggedOut` |
| `GET overview` | — | `requirements`、`bugs`、`requirementsTotal`、`requirementsComplete`、`bugsTotal`、`bugsComplete`、`loadedAt`、`account` |
| `POST subtasks` | `{ taskNo }` | `taskNo`、`subTasks` |
| `POST attachments` | `{ taskNo }` | `taskNo`、`attachments` |
| `POST subtask-options` | — | `users`、`teams` |
| `POST create-subtask` | `{ taskNo, name, days, userId, teamId, status }` | `taskNo`、`subTasks`（重新读取；读取失败时还有 `readError`） |
| `POST change-status` | `{ id, status }` | `changed`、`task` |
| `POST change-subtask-status` | `{ taskNo, id, status }` | `taskNo`、`id`、`status`、`subTasks` |
| `GET asset?url=…&download=1` | 查询参数 `url`，可选 `download=1` | 图片或附件二进制（仅当前登录服务器的 `/devops/files/`） |

失败响应为 `{ ok: false, error: "<稳定代码>", message: "<补充说明>" }`，代码包括 `bad-request`、`not-connected`、`login-required`、`login-failed`、`upstream`、`bad-upstream-request`、`network`、`timeout`、`bad-response`、`http-error`、`not-found`、`storage`、`internal`。

## 注册与卸载

- 包补丁 `cordis.patch.yml` 只有一个 `insert` 操作，插入 Host 行
  `@dsh-local/view-b5f8fe34-ee9f-478b-9236-376fb5d0de99:efficiency-workbench`。
- Client 模块在 `sidebar.panellist` 注册入口，并在 `main` 用同一个 key
  `@dsh-local/view-b5f8fe34-ee9f-478b-9236-376fb5d0de99:workbench` 注册页面，所以侧栏选中态和实际面板一致。
- 侧栏入口、页面、语言字典都用 `ctx.slots.inject` / `ctx.slots.register` / `ctx.locale.register` / `ctx.effect` 绑定插件生命周期。注销时释放本插件自己的侧栏入口、页面和字典；只有在当前选中的正是本插件页面时才调用 `layout.selectPanel(null)` 返回对话，不会重置其它插件的面板。
- Host 的 11 条路由随插件卸载移除。插件不安装、不启用、不修改其它插件或 profile 配置。

## 目录

- `index.js` — Host 入口：11 条路由、请求体校验、错误信封、图片/附件代理。
- `lib/devops.js` — devops-server 的 HTTP 客户端、分页、Normalize、状态枚举。
- `lib/workbench.js` — Host 会话 / 本机登录记录、读操作与写操作校验。
- `client.js` — Client 模块工厂：中英文字典、侧栏图标、页面、详情、状态编辑、新建子任务对话框、样式。
- `cordis.patch.yml` — 唯一的插入行（JSON 数组，也是合法 YAML）。
- `locale/*.json` — 插件管理器显示的标题与说明。
- `icon.svg` — 原创的看板 / 勾选图标（36×36，SVG）。
- `test/` — Node 内置测试运行器的测试（假 devops-server + 假 DSH 凭据 / Host 上下文）；不在 `files` 的发布内容中。

## 检查

```bash
npm test
```

测试不需要安装依赖，覆盖：包清单与补丁、语言资源与图标、Client 注册 / 卸载、Host 路由集合、登录与凭据记录、本机记录自动登录、会话过期重新登录、两列列表的分页与 Normalize、子任务读取、选项读取、子任务校验与固定请求字段、需求 / BUG 状态切换的校验与固定请求字段、退出登录、以及服务器地址规范化。当前共 11 个测试用例。

`client.js` 已经是浏览器模块格式（`window.__ModuleLoader__.load(...)` 工厂），本包没有构建步骤。自动化测试全部针对本地假服务端，不连接真实效能平台；实际登录和页面操作已在 DSH `0.4.0-rc.1` 上手动验证。

## License

MIT
