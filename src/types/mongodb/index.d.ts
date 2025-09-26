declare module 'mongodb' {
	export type Db = any;
	export type Collection<T = any> = any;
	export type Filter<T = any> = any;
	export type UpdateFilter<T = any> = any;
	export interface FindOneAndUpdateOptions {
		[key: string]: any;
	}
} 