# DeployDarRequest


## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**darBase64** | **string** | The DAR file, base64-encoded. The decoded size is limited by the connector\&#39;s maxDarBytes option (16 MiB by default, 32 MiB at most). | [default to undefined]
**packageId** | **string** | Main package ID of the DAR, for example main_package_id from &#x60;dpm damlc inspect-dar --json&#x60;. It must match the DAR manifest\&#39;s Main-Dalf, and after the upload the connector confirms that this package is vetted. | [default to undefined]
**synchronizerId** | **string** | Synchronizer to vet the packages on. Defaults to the participant\&#39;s default synchronizer, in which case the vetting check accepts any synchronizer of this participant. | [optional] [default to undefined]

## Example

```typescript
import { DeployDarRequest } from './api';

const instance: DeployDarRequest = {
    darBase64,
    packageId,
    synchronizerId,
};
```

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)
