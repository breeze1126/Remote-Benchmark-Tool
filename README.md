# 远程基准测试工具

一个通过 Web 界面在远程服务器上执行基准测试的工具。

## 快速开始

### 1. 配置服务器连接

编辑 config.json，填入你的 SSH 连接信息：

`json
{
  \"server\": {
    \"host\": \"192.168.1.100\",
    \"port\": 22,
    \"username\": \"你的用户名\",
    \"password\": \"你的密码\"
  }
}
`

### 2. 安装依赖

`ash
cd benchmark-tool
npm install
`

### 3. 启动服务

`ash
npm start
`

### 4. 访问 Web 界面

打开浏览器访问: http://localhost:3000

## 添加新的测试

在 	ests/ 目录下创建新的 JSON 文件：

`json
{
  \"id\": \"mytest\",
  \"name\": \"我的测试\",
  \"description\": \"测试描述\",
  \"icon\": \"🔬\",
  \"install\": \"sudo apt-get install -y mytool\",
  \"installCheck\": \"which mytool\",
  \"commands\": {
    \"default\": \"mytool --run\"
  },
  \"resultParse\": {
    \"pattern\": \"Score: (\\d+)\"
  }
}
`

重启服务后，新测试会自动显示在页面上。

## 内置测试

- **FIO** - 磁盘 I/O 测试
- **Stream** - 内存带宽测试

## 目录结构

`
benchmark-tool/
├── config.json        # SSH 配置
├── server.js          # 后端服务
├── ssh-lib.js         # SSH 连接库
├── package.json       # 依赖配置
├── tests/             # 测试定义
│   ├── fio.json
│   └── stream.json
├── public/            # 前端页面
│   └── index.html
└── results/           # 测试结果
`

## 注意事项

- 确保远程服务器可以 SSH 访问
- 运行 FIO 等测试需要 sudo 权限
- 测试前请确保目标服务器已安装对应工具
