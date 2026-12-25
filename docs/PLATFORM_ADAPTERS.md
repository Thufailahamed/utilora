# Platform Adapters

`FileReference`, `FileAdapter`, `StorageAdapter`, and `PlatformAdapter` define platform boundaries. Browser files use File/ArrayBuffer and native files use Expo FileSystem. Both read bounded bytes locally. Node has an explicit allowed-root reader for future use. Remote tools accept structured bytes, never arbitrary paths. Secure remote file storage and full native adapter coverage are pending.
