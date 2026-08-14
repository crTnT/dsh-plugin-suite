# dsh-plugin-manager-core

`dsh-plugin-center` 和 `dsh-plugin-updater` 共用的本地核心库。

提供：

- DSH profile 清单读取；
- 版本比较和 npm registry 查询；
- GitHub/awesome-dsh-plugin 社区目录缓存；
- 安装、更新、备份、回滚和健康检查；
- 对本地源码链接插件的安全识别。

这个包不是单独显示在 Harness UI 中的插件。它作为两个管理插件的源码依赖使用。

## License

MIT
